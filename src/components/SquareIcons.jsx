import { createLucideIcon } from 'lucide-react';

export const SquareAlert = createLucideIcon('SquareAlert', [
  ['rect', { x: 3, y: 3, width: 18, height: 18, key: 'frame' }],
  ['path', { d: 'M12 8v4m0 4h.01', key: 'mark' }],
]);

export const SquareClock = createLucideIcon('SquareClock', [
  ['rect', { x: 3, y: 3, width: 18, height: 18, key: 'frame' }],
  ['path', { d: 'M12 7v5l3 2', key: 'hands' }],
]);

export const SquareDashed = createLucideIcon('SquareDashed', [
  ['path', { d: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5', key: 'frame' }],
]);

export const SquareDot = createLucideIcon('SquareDot', [
  ['rect', { x: 3, y: 3, width: 18, height: 18, key: 'frame' }],
  [
    'rect',
    { x: 10, y: 10, width: 4, height: 4, fill: 'currentColor', stroke: 'none', key: 'mark' },
  ],
]);

export const SquareSplit = createLucideIcon('SquareSplit', [
  ['rect', { x: 3, y: 5, width: 18, height: 14, key: 'frame' }],
  ['path', { d: 'M12 5v14', key: 'divider' }],
]);
