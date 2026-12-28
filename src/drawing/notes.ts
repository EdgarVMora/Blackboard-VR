import { createCanvas } from '../scene/canvasTextures'
import { BOARD, COLORS } from '../scene/spatialTokens'
import type { Rect } from './rect'

/** Nota de texto. Se guarda como objeto, no como píxeles, para poder moverla. */
export type Note = { id: number; x: number; y: number; text: string; color: string; size: number }

const PLACEHOLDER = 'Escribe…'
const CARET = '|'
/** Ancho del cuadro en función del tamaño de letra: unas 24 letras por renglón. */
const WIDTH_IN_EMS = 13
const PADDING_IN_EMS = 0.6
const LINE_HEIGHT = 1.3

const measure = createCanvas(1, 1).ctx
const fontOf = (size: number) => `500 ${size}px system-ui, sans-serif`

function breakWord(word: string, maxWidth: number) {
  const parts = ['']
  for (const letter of word) {
    const joined = parts[parts.length - 1] + letter
    if (measure.measureText(joined).width <= maxWidth) parts[parts.length - 1] = joined
    else parts.push(letter)
  }
  return parts
}

function wrap(text: string, size: number, maxWidth: number) {
  measure.font = fontOf(size)
  return text.split('\n').flatMap((paragraph) => {
    const lines = ['']
    for (const word of paragraph.split(' ').flatMap((part) => breakWord(part, maxWidth))) {
      const last = lines[lines.length - 1]
      const joined = last ? `${last} ${word}` : word
      if (measure.measureText(joined).width <= maxWidth) lines[lines.length - 1] = joined
      else lines.push(word)
    }
    return lines
  })
}

/** Renglones y cuadro de la nota, siempre dentro del lienzo. */
function layoutNote({ x, y, text, size }: Note) {
  const width = Math.min(size * WIDTH_IN_EMS, BOARD.textureWidth)
  const padding = size * PADDING_IN_EMS
  const lines = wrap(text, size, width - padding * 2)
  const height = lines.length * size * LINE_HEIGHT + padding * 2
  const box: Rect = {
    x: Math.max(0, Math.min(x, BOARD.textureWidth - width)),
    y: Math.max(0, Math.min(y, BOARD.textureHeight - height)),
    width,
    height,
  }
  return { box, lines, padding }
}

const withCaret = (note: Note): Note => ({ ...note, text: (note.text || PLACEHOLDER) + CARET })

export function noteBounds(note: Note, editing = false): Rect {
  return layoutNote(editing ? withCaret(note) : note).box
}

export const fitsOnBoard = (note: Note) =>
  noteBounds(note, true).height <= BOARD.textureHeight

export function drawNote(ctx: CanvasRenderingContext2D, note: Note, editing: boolean) {
  const { box, lines, padding } = layoutNote(editing ? withCaret(note) : note)
  ctx.save()
  // Tiñe en vez de tapar: lo dibujado debajo de la nota sigue a la vista.
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = COLORS.note
  ctx.fillRect(box.x, box.y, box.width, box.height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.strokeStyle = editing ? COLORS.selected : COLORS.noteBorder
  ctx.lineWidth = 4
  ctx.strokeRect(box.x + 2, box.y + 2, box.width - 4, box.height - 4)
  ctx.fillStyle = note.color
  ctx.font = fontOf(note.size)
  ctx.textBaseline = 'middle'
  lines.forEach((line, i) => {
    ctx.fillText(line, box.x + padding, box.y + padding + (i + 0.5) * note.size * LINE_HEIGHT)
  })
  ctx.restore()
}
