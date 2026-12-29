import { SaxesParser, type SaxesTagNS } from 'saxes'
import { DocReadError, requireDoc } from '../../errors'
import { aesBlocks, agileHash, isAgileHashName } from './scheme'
import type { AgileEncryption, AgileScheme } from './types'

const encryptionNs = 'http://schemas.microsoft.com/office/2006/encryption'
const passwordNs = 'http://schemas.microsoft.com/office/2006/keyEncryptor/password'

/** @param tag - Element with unqualified descriptor attributes. @param key - Attribute name. @returns Its required value. */
function attribute(tag: SaxesTagNS, key: string): string {
  const value = tag.attributes[key]?.value
  requireDoc(value !== undefined, 'invalid-encryption', 'Missing Office encryption attribute')
  return value
}

/** @param tag - Owning element. @param key - Binary attribute. @param sizes - Accepted decoded lengths. @returns Decoded bytes. */
function binary(tag: SaxesTagNS, key: string, ...sizes: number[]): Uint8Array {
  const value = atob(attribute(tag, key))
  requireDoc(sizes.includes(value.length), 'invalid-encryption', 'Invalid Office encryption field length')
  return Uint8Array.from(value, character => character.charCodeAt(0))
}

/** @param tag - Password or package cipher declaration. @returns Salt and scheme after admitting the complete algorithm tuple. */
function declaration(tag: SaxesTagNS): { salt: Uint8Array, scheme: AgileScheme } {
  const hash = attribute(tag, 'hashAlgorithm')
  const bits = attribute(tag, 'keyBits')
  requireDoc(attribute(tag, 'cipherAlgorithm') === 'AES' && attribute(tag, 'cipherChaining') === 'ChainingModeCBC'
    && isAgileHashName(hash) && ['128', '192', '256'].includes(bits),
  'unsupported-encryption', 'Unsupported Office encryption algorithms')
  const scheme: AgileScheme = { keyBytes: Number(bits) / 8, hash }
  requireDoc(attribute(tag, 'saltSize') === '16' && attribute(tag, 'blockSize') === '16'
    && attribute(tag, 'hashSize') === String(agileHash(hash).size), 'invalid-encryption', 'Invalid Office encryption field sizes')
  return { salt: binary(tag, 'saltValue', 16), scheme }
}

/** @param xml - Bounded UTF-8 descriptor after the binary header. @returns One validated password envelope. */
export function readAgileDescriptor(xml: Uint8Array): AgileEncryption {
  const parser = new SaxesParser({ xmlns: true })
  const path: string[] = []
  const elements = new Map<string, SaxesTagNS>()
  const allowed = new Set(['encryption', 'encryption/keyData', 'encryption/dataIntegrity', 'encryption/keyEncryptors',
    'encryption/keyEncryptors/keyEncryptor', 'encryption/keyEncryptors/keyEncryptor/encryptedKey'])
  try {
    parser.on('doctype', () => { throw new DocReadError('invalid-encryption', 'Unexpected encryption document type') })
    parser.on('opentag', tag => {
      path.push(tag.local)
      const location = path.join('/')
      requireDoc(allowed.has(location), 'unsupported-encryption', 'Unsupported Office encryption descriptor')
      if (tag.local === 'keyEncryptor') {
        requireDoc(attribute(tag, 'uri') === passwordNs && !elements.has(location),
          'unsupported-encryption', 'A single password key encryptor is required')
      }
      requireDoc(tag.uri === (tag.local === 'encryptedKey' ? passwordNs : encryptionNs),
        'unsupported-encryption', 'Unsupported Office encryption namespace')
      requireDoc(!elements.has(location), 'invalid-encryption', 'Duplicate encryption descriptor element')
      elements.set(location, tag)
    })
    parser.on('closetag', () => { path.pop() })
    parser.write(new TextDecoder('utf-8', { fatal: true }).decode(xml)).close()
    const data = elements.get('encryption/keyData')
    const integrity = elements.get('encryption/dataIntegrity')
    const password = elements.get('encryption/keyEncryptors/keyEncryptor/encryptedKey')
    requireDoc(data && integrity && password, 'invalid-encryption', 'Incomplete password-encrypted package')
    const spins = attribute(password, 'spinCount')
    requireDoc(/^\d+$/u.test(spins), 'invalid-encryption', 'Invalid Office password iteration count')
    const spinCount = Number(spins)
    requireDoc(spinCount <= 1_000_000, 'limit-exceeded', 'Office password iteration limit exceeded')
    const keyData = declaration(data)
    const encryptor = declaration(password)
    const passwordHash = aesBlocks(agileHash(encryptor.scheme.hash).size)
    const packageHash = aesBlocks(agileHash(keyData.scheme.hash).size)
    return { packageScheme: keyData.scheme, passwordScheme: encryptor.scheme,
      packageSalt: keyData.salt, passwordSalt: encryptor.salt, spinCount,
      verifier: binary(password, 'encryptedVerifierHashInput', 16),
      verifierHash: binary(password, 'encryptedVerifierHashValue', passwordHash),
      packageKey: binary(password, 'encryptedKeyValue', aesBlocks(keyData.scheme.keyBytes)),
      // The specification uses the salt length for the HMAC key. Word writes a hash-length key.
      hmacKey: binary(integrity, 'encryptedHmacKey', 16, packageHash), hmacValue: binary(integrity, 'encryptedHmacValue', packageHash) }
  } catch (error) {
    if (error instanceof DocReadError) throw error
    throw new DocReadError('invalid-encryption', 'Malformed Office encryption descriptor')
  }
}

/** @param bytes - A small descriptor field. @returns Standard base64 attribute value. */
function base64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
}

const certificateNs = 'http://schemas.microsoft.com/office/2006/keyEncryptor/certificate'

/** @param info - AES-256 / SHA-512 envelope with newly generated package and integrity fields. @returns Agile 4.4 EncryptionInfo stream in Word's own layout. */
export function writeAgileDescriptor(info: AgileEncryption): Uint8Array {
  const profile = 'saltSize="16" blockSize="16" keyBits="256" hashSize="64" cipherAlgorithm="AES" cipherChaining="ChainingModeCBC" hashAlgorithm="SHA512"'
  const xml = new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
    + `<encryption xmlns="${encryptionNs}" xmlns:p="${passwordNs}" xmlns:c="${certificateNs}">`
    + `<keyData ${profile} saltValue="${base64(info.packageSalt)}"/>`
    + `<dataIntegrity encryptedHmacKey="${base64(info.hmacKey)}" encryptedHmacValue="${base64(info.hmacValue)}"/>`
    + `<keyEncryptors><keyEncryptor uri="${passwordNs}">`
    + `<p:encryptedKey spinCount="${info.spinCount}" ${profile} saltValue="${base64(info.passwordSalt)}" encryptedVerifierHashInput="${base64(info.verifier)}" encryptedVerifierHashValue="${base64(info.verifierHash)}" encryptedKeyValue="${base64(info.packageKey)}"/>`
    + '</keyEncryptor></keyEncryptors></encryption>')
  const bytes = new Uint8Array(8 + xml.byteLength)
  bytes.set([4, 0, 4, 0, 0x40, 0, 0, 0])
  bytes.set(xml, 8)
  return bytes
}
