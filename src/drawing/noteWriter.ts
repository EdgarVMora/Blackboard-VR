import { createStore } from '../lib/createStore'
import { sketch } from './sketch'

export type KeyAction =
  | 'shift'
  | 'backspace'
  | 'page'
  | 'accent'
  | 'space'
  | 'newline'
  | 'done'
/** Una letra tal cual o una acción. */
export type Key = { char: string } | { action: KeyAction }
export type KeyboardMode = { shift: boolean; accent: boolean; symbols: boolean }

const MAX_LENGTH = 500
const ACUTE = '\u0301'

const mode = createStore<KeyboardMode>({ shift: true, accent: false, symbols: false })
export const useKeyboardMode = mode.use

/** Tras escribir, la mayúscula y el acento se sueltan solos. */
const release = () => mode.set({ shift: false, accent: false })

function append(text: string) {
  const next = sketch.noteText() + text
  if (next.length <= MAX_LENGTH) sketch.typeNote(next)
}

/** Empieza en mayúscula si la nota está vacía. */
export function startWriting() {
  mode.set({ shift: sketch.noteText() === '', accent: false, symbols: false })
}

export function eraseLetter() {
  sketch.typeNote([...sketch.noteText()].slice(0, -1).join(''))
}

export function applyCase(char: string, { shift, accent }: KeyboardMode) {
  const letter = accent && 'aeiou'.includes(char) ? (char + ACUTE).normalize('NFC') : char
  return shift ? letter.toUpperCase() : letter
}

export function pressKey(key: Key) {
  if (!sketch.isWriting()) return
  if ('char' in key) {
    append(applyCase(key.char, mode.get()))
    return release()
  }
  const { shift, accent, symbols } = mode.get()
  switch (key.action) {
    case 'shift':
      return mode.set({ shift: !shift })
    case 'accent':
      return mode.set({ accent: !accent })
    case 'page':
      return mode.set({ symbols: !symbols })
    case 'space':
      return append(' ')
    case 'newline':
      append('\n')
      return mode.set({ shift: true })
    case 'backspace':
      return eraseLetter()
    case 'done':
      return sketch.endNote()
  }
}

/** Teclado físico: en la computadora o uno Bluetooth. Devuelve `true` si usó la tecla. */
export function handlePhysicalKey(event: KeyboardEvent) {
  if (!sketch.isWriting() || event.metaKey || event.ctrlKey || event.isComposing) return false
  if (event.key === 'Escape' || (event.key === 'Enter' && !event.shiftKey)) sketch.endNote()
  else if (event.key === 'Enter') append('\n')
  else if (event.key === 'Backspace') eraseLetter()
  else if ([...event.key].length === 1) append(event.key)
  else return false
  return true
}
