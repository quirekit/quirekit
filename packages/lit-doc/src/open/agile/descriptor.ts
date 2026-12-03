import { SaxesParser, type SaxesTagNS } from 'saxes'
import { DocReadError, requireDoc } from '../../errors'
import type { AgileEncryption } from './types'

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

/** @param tag - Password or package cipher declaration. @returns Salt after admitting the complete algorithm tuple. */
function salt(tag: SaxesTagNS): Uint8Array {
  requireDoc(attribute(tag, 'cipherAlgorithm') === 'AES' && attribute(tag, 'cipherChaining') === 'ChainingModeCBC'
    && attribute(tag, 'hashAlgorithm') === 'SHA512' && attribute(tag, 'keyBits') === '256',
  'unsupported-encryption', 'Unsupported Office encryption algorithms')
  requireDoc(attribute(tag, 'saltSize') === '16' && attribute(tag, 'blockSize') === '16' && attribute(tag, 'hashSize') === '64',
    'invalid-encryption', 'Invalid AES-256/SHA-512 field sizes')
  return binary(tag, 'saltValue', 16)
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
    return { packageSalt: salt(data), passwordSalt: salt(password), spinCount,
      verifier: binary(password, 'encryptedVerifierHashInput', 16), verifierHash: binary(password, 'encryptedVerifierHashValue', 64),
      packageKey: binary(password, 'encryptedKeyValue', 32),
      // The specification uses the salt length for the HMAC key. Word also writes a full SHA-512-length key.
      hmacKey: binary(integrity, 'encryptedHmacKey', 16, 64), hmacValue: binary(integrity, 'encryptedHmacValue', 64) }
  } catch (error) {
    if (error instanceof DocReadError) throw error
    throw new DocReadError('invalid-encryption', 'Malformed Office encryption descriptor')
  }
}
