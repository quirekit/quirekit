import { expect, it } from 'vitest'
import { operation } from '../../testing/formatting'
import { tableDocument } from '../../testing/tables/document'
import { createDocxSourcePlan } from '../plan'

it.each([0xd5ff, 0xd543])('keeps cell membership and later formatting after unknown table property %i', opcode => {
  const row = { texts: ['Party A', 'Party B'], edges: [0, 1440, 2880] }
  const height = operation(0x9407, 104, 1)
  const input = tableDocument([{ ...row, properties: [...operation(opcode, 2, 3, 0), ...height] }])
  const result = createDocxSourcePlan(input)
  expect(result.report.recovery).toBeUndefined()
  expect(result.report.source.tables).toBe(1)
  expect(result.plan).toEqual(createDocxSourcePlan(tableDocument([{ ...row, properties: height }])).plan)
  expect(result.report.diagnostics).toContainEqual(expect.objectContaining({ code: 'table-extension-omitted',
    kind: 'loss', source: 'tables', message: expect.stringContaining('0x' + opcode.toString(16)) }))
  expect(() => createDocxSourcePlan(input, { lossPolicy: 'strict' })).toThrow(/Unknown table property/)
})
