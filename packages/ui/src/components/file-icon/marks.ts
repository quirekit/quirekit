import type { QuireKitFileKind, QuireKitFileMark } from './types';

/** Marks on the shared file silhouette: a Q with a nib tail, connected topics and a freehand stroke. */
export const fileMarks: Readonly<Partial<Record<QuireKitFileKind, QuireKitFileMark>>> = {
  'block-document': { fill: 'M15.5 14.7a7.7 7.7 0 1 1 0 15.4a7.7 7.7 0 1 1 0 -15.4ZM15.5 17.5a4.9 4.9 0 1 0 0 9.8a4.9 4.9 0 1 0 0 -9.8ZM23.08 23.74C22.65 26.4 23.2 29.3 24.9 31.8C22.4 30.1 19.5 29.55 16.84 29.98Z' },
  'mind-map': {
    fill: 'M6.8 21.5h3.4a1.8 1.8 0 0 1 1.8 1.8v2.4a1.8 1.8 0 0 1-1.8 1.8H6.8A1.8 1.8 0 0 1 5 25.7v-2.4a1.8 1.8 0 0 1 1.8-1.8ZM21.1 15.8h4.3a1.6 1.6 0 0 1 1.6 1.6v2.2a1.6 1.6 0 0 1-1.6 1.6h-4.3a1.6 1.6 0 0 1-1.6-1.6v-2.2a1.6 1.6 0 0 1 1.6-1.6ZM21.1 27.8h4.3a1.6 1.6 0 0 1 1.6 1.6v2.2a1.6 1.6 0 0 1-1.6 1.6h-4.3a1.6 1.6 0 0 1-1.6-1.6v-2.2a1.6 1.6 0 0 1 1.6-1.6Z',
    stroke: 'M11 24.5h4.5M20 18.5h-2.2a2.3 2.3 0 0 0-2.3 2.3v7.4a2.3 2.3 0 0 0 2.3 2.3H20'
  },
  whiteboard: { stroke: 'M6.5 30.5c2.5-7.5 5.5-11.5 7.3-10.4 2.4 1.5-2.6 9.2.2 10 2.3.7 3.6-5.5 5.7-5.1 1.7.3.3 4 2.3 4.3 1.3.2 2.3-.8 3.2-2' }
};
