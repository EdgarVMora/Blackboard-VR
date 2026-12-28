/** Medidas espaciales del proyecto, en metros y radianes. Fuente: CLAUDE.md */

const BOARD_WIDTH = 1.2
const BOARD_HEIGHT = 0.75
/** Dos filas de botones de 6 cm con aire alrededor. */
const TRAY_HEIGHT = 0.2
const TRAY_TILT = (25 * Math.PI) / 180
const TRAY_GAP = 0.1

export const BOARD = {
  width: BOARD_WIDTH,
  height: BOARD_HEIGHT,
  distance: 1.25,
  /** Al acercarla: los bordes se alcanzan con el brazo, sin inclinarse. */
  nearDistance: 0.5,
  nearBelowEyes: 0.2,
  /** Altura usada en escritorio, cuando no hay cabeza que medir. */
  defaultHeight: 1.35,
  /** El centro queda ~10° por debajo de los ojos: 1.25 m · tan(10°). */
  belowEyes: 1.25 * Math.tan((10 * Math.PI) / 180),
  textureWidth: 1920,
  textureHeight: 1200,
  /** Divide exacto el lienzo: 40 × 25 celdas de 3 cm. */
  dotStepPx: 48,
  dotRadiusPx: 4,
} as const

export const TRAY = {
  width: 1.1,
  height: TRAY_HEIGHT,
  /** Los grupos de cada fila se reparten en este ancho. */
  contentWidth: 1.05,
  tilt: TRAY_TILT,
  /** Centro de la bandeja: su borde superior queda TRAY_GAP bajo el lienzo. */
  y: -BOARD_HEIGHT / 2 - TRAY_GAP - (TRAY_HEIGHT / 2) * Math.cos(TRAY_TILT),
  z: 0.05,
} as const

export const HANDLE = {
  width: 0.3,
  height: 0.03,
  hitHeight: 0.07,
  /** A mitad del hueco entre el lienzo y la bandeja. */
  y: -BOARD_HEIGHT / 2 - TRAY_GAP / 2,
} as const

/** Etiqueta de grosor y zoom: a la derecha de la agarradera. */
export const STATUS = {
  width: 0.28,
  height: 0.035,
  x: BOARD_WIDTH / 2 - 0.14,
  y: -BOARD_HEIGHT / 2 - TRAY_GAP / 2,
} as const

/** Mientras se escribe, sustituye a la bandeja y a la agarradera. */
const KEY_PITCH = 0.066
const KEYBOARD_HEIGHT = KEY_PITCH * 5 + 0.02
export const KEYBOARD = {
  /** De centro a centro de tecla: 6 cm de tecla más la separación. */
  pitch: KEY_PITCH,
  gap: 0.006,
  width: KEY_PITCH * 10 + 0.02,
  height: KEYBOARD_HEIGHT,
  y: -BOARD_HEIGHT / 2 - 0.02 - (KEYBOARD_HEIGHT / 2) * Math.cos(TRAY_TILT),
} as const

export const BUTTON = {
  size: 0.06,
  gap: 0.012,
  rowGap: 0.02,
  hoverScale: 1.08,
  hoverSeconds: 0.18,
} as const

export const COLORS = {
  board: '#F2F2EE',
  dot: '#B9BDC2',
  frame: '#C9CCCB',
  tray: '#DCDEDC',
  button: '#F7F7F4',
  buttonHover: '#BFD7FA',
  handle: '#8A93A0',
  label: '#1F2328',
  selected: '#1D6FE0',
  note: '#FFF0B8',
  noteBorder: '#D9C98A',
  backdrop: '#121418',
} as const
