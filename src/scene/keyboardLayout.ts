import type { Key, KeyAction } from '../drawing/noteWriter'
import { KEYBOARD } from './spatialTokens'

/** Tecla colocada; `x` e `y` son su centro, en metros desde el centro del teclado. */
export type PlacedKey = { id: string; key: Key; label: string; x: number; y: number; width: number }

type KeySpec = { key: Key; label: string; units: number }

const chars = (row: string): KeySpec[] =>
  [...row].map((char) => ({ key: { char }, label: char, units: 1 }))

const action = (name: KeyAction, label: string, units: number): KeySpec => ({
  key: { action: name },
  label,
  units,
})

/** Cada fila suma 10 unidades. */
const bottomRow = (pageLabel: string): KeySpec[] => [
  action('page', pageLabel, 1.5),
  action('accent', '´', 1),
  ...chars(','),
  action('space', 'Espacio', 2.5),
  ...chars('.'),
  action('newline', 'Renglón', 1.5),
  action('done', 'Listo', 1.5),
]

const middleRow = (letters: string): KeySpec[] => [
  action('shift', 'Mayús', 1.5),
  ...chars(letters),
  action('backspace', 'Borrar', 1.5),
]

const LETTERS = [
  chars('1234567890'),
  chars('qwertyuiop'),
  chars('asdfghjklñ'),
  middleRow('zxcvbnm'),
  bottomRow('¿? #'),
]

const SYMBOLS = [
  chars('1234567890'),
  chars('¿?¡!()"\':;'),
  chars('-_/+=*%$#@'),
  middleRow('&<>[]€ü'),
  bottomRow('abc'),
]

function place(rows: KeySpec[][]): PlacedKey[] {
  const { pitch, gap } = KEYBOARD
  return rows.flatMap((row, rowIndex) => {
    let left = -5 * pitch
    return row.map(({ key, label, units }) => {
      const x = left + (units * pitch) / 2
      left += units * pitch
      const y = ((rows.length - 1) / 2 - rowIndex) * pitch
      return { id: `${rowIndex}:${label}`, key, label, x, y, width: units * pitch - gap }
    })
  })
}

export const KEYBOARD_PAGES = { letters: place(LETTERS), symbols: place(SYMBOLS) }
