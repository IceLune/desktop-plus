import { OcticonSymbolVariant } from '.'

// Match the monochrome title bar glyph, with the three nodes and curved
// branch of the Custom icon. The branch and plus are cut out of the tile.
export const customLogo: OcticonSymbolVariant = {
  w: 16,
  h: 16,
  p: [
    [
      'M4 0H12A4 4 0 0 1 16 4V12A4 4 0 0 1 12 16H4A4 4 0 0 1 0 12V4A4 4 0 0 1 4 0Z',
      'M3.8 5.604V10.396A1.75 1.75 0 1 0 5.2 10.396',
      'C5.4 8.15 10.1 9.35 10.7 5.604A1.75 1.75 0 1 0 9.3 5.604',
      'C9.05 7.45 6.9 6.85 5.2 8.15V5.604A1.75 1.75 0 1 0 3.8 5.604Z',
      'M10.3 8.65V10.45H8.5V11.85H10.3V13.65H11.7V11.85H13.5V10.45H11.7V8.65Z',
      'M3.8 4a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0 -1.4 0Z',
      'M3.8 12a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0 -1.4 0Z',
      'M9.3 4a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0 -1.4 0Z',
    ].join(' '),
  ],
}
