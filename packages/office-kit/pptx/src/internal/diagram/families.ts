import { smartArtLayouts, type SmartArtLayout } from './types.ts';

/** @param name - Native layout id suffix. @returns Layout families whose topology we can regenerate. */
export function familyOf(name: string): SmartArtLayout | null {
  if (/^(?:hierarchy[0-9]+|orgChart[0-9]+)(?:#[0-9]+)?$/iu.test(name)) return 'hierarchy';
  if (name === 'list1' || name === 'vList1') return 'list';
  if (name === 'process1') return 'process';
  if (name === 'cycle1') return 'cycle';
  // PowerPoint may suffix a saved custom definition to disambiguate it.
  const base = name.replace(/#[0-9]+$/u, '');
  return smartArtLayouts.find(layout => base === 'quire-' + layout) ?? null;
}

/** @param layout - Chosen family. @returns Stable id linking a custom layout to its model. */
export function definitionId(layout: SmartArtLayout): string {
  if (!smartArtLayouts.includes(layout)) throw new RangeError('Unknown SmartArt layout.');
  return 'urn:quirekit:smartart:layout/quire-' + layout;
}
