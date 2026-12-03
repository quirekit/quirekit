import type { ShapeLineEnd } from './types'

/**
 * OfficeArt shape types (MS-ODRAW MSOSPT) that have an equivalent DrawingML preset.
 * Types absent from this table keep their explicit refusal instead of a guessed outline. Adjustment
 * values are not projected; shapes draw with the preset's default adjustments.
 */
const presets = new Map<number, string>([
  [1, 'rect'], [2, 'roundRect'], [3, 'ellipse'], [4, 'diamond'], [5, 'triangle'], [6, 'rtTriangle'],
  [7, 'parallelogram'], [8, 'trapezoid'], [9, 'hexagon'], [10, 'octagon'], [11, 'plus'], [12, 'star5'],
  [13, 'rightArrow'], [15, 'homePlate'], [16, 'cube'], [20, 'line'], [21, 'plaque'], [22, 'can'], [23, 'donut'],
  [32, 'straightConnector1'], [33, 'bentConnector2'], [34, 'bentConnector3'], [35, 'bentConnector4'], [36, 'bentConnector5'],
  [37, 'curvedConnector2'], [38, 'curvedConnector3'], [39, 'curvedConnector4'], [40, 'curvedConnector5'],
  [41, 'callout1'], [42, 'callout2'], [43, 'callout3'], [44, 'accentCallout1'], [45, 'accentCallout2'], [46, 'accentCallout3'],
  [47, 'borderCallout1'], [48, 'borderCallout2'], [49, 'borderCallout3'],
  [50, 'accentBorderCallout1'], [51, 'accentBorderCallout2'], [52, 'accentBorderCallout3'],
  [53, 'ribbon'], [54, 'ribbon2'], [55, 'chevron'], [56, 'pentagon'], [57, 'noSmoking'], [58, 'star8'], [59, 'star16'], [60, 'star32'],
  [61, 'wedgeRectCallout'], [62, 'wedgeRoundRectCallout'], [63, 'wedgeEllipseCallout'], [64, 'wave'], [65, 'foldedCorner'],
  [66, 'leftArrow'], [67, 'downArrow'], [68, 'upArrow'], [69, 'leftRightArrow'], [70, 'upDownArrow'],
  [71, 'irregularSeal1'], [72, 'irregularSeal2'], [73, 'lightningBolt'], [74, 'heart'], [76, 'quadArrow'],
  [77, 'leftArrowCallout'], [78, 'rightArrowCallout'], [79, 'upArrowCallout'], [80, 'downArrowCallout'],
  [81, 'leftRightArrowCallout'], [82, 'upDownArrowCallout'], [83, 'quadArrowCallout'], [84, 'bevel'],
  [85, 'leftBracket'], [86, 'rightBracket'], [87, 'leftBrace'], [88, 'rightBrace'], [89, 'leftUpArrow'], [90, 'bentUpArrow'],
  [91, 'bentArrow'], [92, 'star24'], [93, 'stripedRightArrow'], [94, 'notchedRightArrow'], [95, 'blockArc'], [96, 'smileyFace'],
  [97, 'verticalScroll'], [98, 'horizontalScroll'], [99, 'circularArrow'], [101, 'uturnArrow'], [102, 'curvedRightArrow'],
  [103, 'curvedLeftArrow'], [104, 'curvedUpArrow'], [105, 'curvedDownArrow'], [106, 'cloudCallout'], [107, 'ellipseRibbon'],
  [108, 'ellipseRibbon2'], [109, 'flowChartProcess'], [110, 'flowChartDecision'], [111, 'flowChartInputOutput'],
  [112, 'flowChartPredefinedProcess'], [113, 'flowChartInternalStorage'], [114, 'flowChartDocument'], [115, 'flowChartMultidocument'],
  [116, 'flowChartTerminator'], [117, 'flowChartPreparation'], [118, 'flowChartManualInput'], [119, 'flowChartManualOperation'],
  [120, 'flowChartConnector'], [121, 'flowChartPunchedCard'], [122, 'flowChartPunchedTape'], [123, 'flowChartSummingJunction'],
  [124, 'flowChartOr'], [125, 'flowChartCollate'], [126, 'flowChartSort'], [127, 'flowChartExtract'], [128, 'flowChartMerge'],
  [129, 'flowChartOfflineStorage'], [130, 'flowChartOnlineStorage'], [131, 'flowChartMagneticTape'], [132, 'flowChartMagneticDisk'],
  [133, 'flowChartMagneticDrum'], [134, 'flowChartDisplay'], [135, 'flowChartDelay'], [176, 'flowChartAlternateProcess'],
  [177, 'flowChartOffpageConnector'], [182, 'leftRightUpArrow'], [183, 'sun'], [184, 'moon'], [185, 'bracketPair'], [186, 'bracePair'],
  [187, 'star4'], [188, 'doubleWave'], [189, 'actionButtonBlank'], [190, 'actionButtonHome'], [191, 'actionButtonHelp'],
  [192, 'actionButtonInformation'], [193, 'actionButtonForwardNext'], [194, 'actionButtonBackPrevious'], [195, 'actionButtonEnd'],
  [196, 'actionButtonBeginning'], [197, 'actionButtonReturn'], [198, 'actionButtonDocument'], [199, 'actionButtonSound'],
  [200, 'actionButtonMovie'], [202, 'rect'],
])

/** Presets drawn as an open path, which never paint a fill. */
const openPresets = new Set(['line', 'straightConnector1', 'bentConnector2', 'bentConnector3', 'bentConnector4', 'bentConnector5',
  'curvedConnector2', 'curvedConnector3', 'curvedConnector4', 'curvedConnector5'])

/** @param type - Original twelve-bit shape type. @returns Equivalent DrawingML preset, or undefined when no exact preset exists. */
export function readShapePreset(type: number): string | undefined {
  return presets.get(type)
}

/** @param preset - DrawingML preset name. @returns Whether the preset is an open path without a fill area. */
export function isOpenShapePreset(preset: string): boolean {
  return openPresets.has(preset)
}

/**
 * Maps MS-ODRAW MSOLINEDASHING onto the dash families retained by the DOCX and Classic path.
 * @param value - Original lineDashing operand.
 * @returns DrawingML preset dash.
 */
export function readShapeDash(value: number): 'solid' | 'dash' | 'dot' | 'dashDot' {
  if (value === 2 || value === 5) return 'dot'
  if (value === 1 || value === 6 || value === 7) return 'dash'
  return value >= 3 && value <= 10 ? 'dashDot' : 'solid'
}

/**
 * Maps MS-ODRAW MSOLINEEND and its width and length classes onto a DrawingML line end.
 * @param type - Original lineStartArrowhead or lineEndArrowhead operand.
 * @param width - MSOLINEENDWIDTH operand: 0 narrow, 1 medium, 2 wide.
 * @param length - MSOLINEENDLENGTH operand: 0 short, 1 medium, 2 long.
 * @returns DrawingML line end, or undefined for no arrowhead.
 */
export function readShapeLineEnd(type: number, width: number, length: number): ShapeLineEnd | undefined {
  const kind = (['triangle', 'stealth', 'diamond', 'oval', 'arrow'] as const)[type - 1]
  const size = (value: number) => (['sm', 'med', 'lg'] as const)[value] ?? 'med'
  return kind && { type: kind, width: size(width), length: size(length) }
}
