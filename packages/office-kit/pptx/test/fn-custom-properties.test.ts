// getCustomProperties / setCustomProperty — /docProps/custom.xml.

import { describe, expect, it } from 'vitest';
import { createPresentation, getCustomProperties, loadPresentation, savePresentation, setCustomProperty } from '../src/api/index.ts';
import { unzipSync, strFromU8 } from 'fflate';

describe('fn API: custom properties', () => {
  it('creates the part, keeps values across save and load, and removes a property', async () => {
    const pres = createPresentation();
    expect(getCustomProperties(pres)).toEqual({});
    setCustomProperty(pres, 'QuireKit.Brief', '{"delivery":"spoken"}');
    setCustomProperty(pres, 'Reviewer', 'Ann & <Bo>');
    const bytes = await savePresentation(pres);
    const files = unzipSync(bytes);
    expect(strFromU8(files['[Content_Types].xml']!)).toContain('/docProps/custom.xml');
    expect(strFromU8(files['_rels/.rels']!)).toContain('custom-properties');
    const xml = strFromU8(files['docProps/custom.xml']!);
    expect(xml).toContain('pid="2"');
    expect(xml).toContain('pid="3"');
    const reopened = await loadPresentation(bytes);
    expect(getCustomProperties(reopened)).toEqual({ 'QuireKit.Brief': '{"delivery":"spoken"}', Reviewer: 'Ann & <Bo>' });
    setCustomProperty(reopened, 'QuireKit.Brief', '{"delivery":"read"}');
    setCustomProperty(reopened, 'Reviewer', null);
    expect(getCustomProperties(await loadPresentation(await savePresentation(reopened)))).toEqual({ 'QuireKit.Brief': '{"delivery":"read"}' });
  });
});
