import { CanvasTexture, SRGBColorSpace } from 'three'
import { createStore } from '../lib/createStore'
import { createCanvas, drawPaper } from '../scene/canvasTextures'
import { BOARD } from '../scene/spatialTokens'
import { drawNote, fitsOnBoard, noteBounds, type Note } from './notes'
import { createPointFilter, type Point } from './pointFilter'
import { clipToCanvas, contains, intersects, type Rect } from './rect'
import { drawShape, isEmptyShape, shapeBounds, snapToGrid, type Shape } from './shapes'
import {
  applyBrush,
  drawDot,
  drawLastSegment,
  drawStroke,
  drawTail,
  lastSegmentBounds,
  type Stroke,
} from './strokes'
import { isShapeTool, type ActiveTool } from './tools'

export const MAX_UNDO = 30
/** Movimientos menores (en px) no aportan detalle y solo gastan memoria. */
const MIN_POINT_DISTANCE = 1
/** Con menos movimiento (en px) se considera un toque, no un arrastre. */
const DRAG_THRESHOLD = 30

type Operation =
  | { kind: 'stroke'; stroke: Stroke }
  | { kind: 'shape'; shape: Shape }
  | { kind: 'note'; id: number; before: Note | null; after: Note | null }
  | { kind: 'clear'; notes: Note[] }

/** Lo que está haciendo el gatillo en este momento. */
type Action =
  | { kind: 'stroke'; stroke: Stroke; filter: ReturnType<typeof createPointFilter> }
  | { kind: 'shape'; shape: Shape; raw: Point; filter: ReturnType<typeof createPointFilter> }
  | { kind: 'text'; start: Point; note: Note | null; moved: boolean; tool: ActiveTool }
  /** El borrador quitó una nota: no hace nada más hasta soltar. */
  | { kind: 'spent' }

const { textureWidth: W, textureHeight: H } = BOARD
const FULL: Rect = { x: 0, y: 0, width: W, height: H }

/**
 * Boceto de la pizarra. Guarda las operaciones como datos, no como imágenes:
 * `base` contiene la tinta que ya no se puede deshacer e `history` lo que sí.
 * Lo que se ve (`view`) es la tinta (`ink`) con las notas encima.
 */
function createSketch() {
  const paper = createCanvas(W, H)
  drawPaper(paper.ctx)
  const [base, ink, view] = [createCanvas(W, H), createCanvas(W, H), createCanvas(W, H)]
  for (const { ctx } of [base, ink, view]) ctx.drawImage(paper.canvas, 0, 0)

  const pattern = ink.ctx.createPattern(paper.canvas, 'no-repeat')
  if (!pattern) throw new Error('No se pudo preparar el borrador')
  const paperPattern = pattern

  const texture = new CanvasTexture(view.canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4

  const history: Operation[] = []
  const notes = new Map<number, Note>()
  let nextNoteId = 1
  /** Aumenta con cada cambio visible: sirve para saber si hay algo nuevo que guardar. */
  let revision = 0
  let active: Action | null = null
  /** Nota que se está escribiendo y cómo era antes. */
  let editing: { id: number; before: Note | null } | null = null
  /** Avisa a la interfaz para mostrar u ocultar el teclado. */
  const writing = createStore({ active: false })

  /** Actualiza solo la zona indicada de lo que se ve. */
  function compose(area: Rect = FULL) {
    const rect = clipToCanvas(area, W, H)
    if (!rect) return
    const { ctx } = view
    const { x, y, width, height } = rect
    ctx.drawImage(ink.canvas, x, y, width, height, x, y, width, height)
    for (const note of notes.values()) {
      const isEditing = editing?.id === note.id
      if (!intersects(noteBounds(note, isEditing), rect)) continue
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, width, height)
      ctx.clip()
      drawNote(ctx, note, isEditing)
      ctx.restore()
    }
    texture.needsUpdate = true
    revision++
  }

  function setNote(id: number, note: Note | null) {
    if (note) notes.set(id, note)
    else notes.delete(id)
  }

  /** Las notas no son tinta: su estado actual ya vive en `notes`. */
  function drawInk(ctx: CanvasRenderingContext2D, operation: Operation) {
    if (operation.kind === 'clear') ctx.drawImage(paper.canvas, 0, 0)
    else if (operation.kind === 'stroke') drawStroke(ctx, operation.stroke, paperPattern)
    else if (operation.kind === 'shape') drawShape(ctx, operation.shape)
  }

  function commit(operation: Operation) {
    history.push(operation)
    if (history.length > MAX_UNDO) drawInk(base.ctx, history.shift()!)
  }

  function noteAt(point: Point) {
    return [...notes.values()].reverse().find((note) => contains(noteBounds(note), point)) ?? null
  }

  function beginStroke(point: Point, { tool, color, width }: ActiveTool, now: number, minCutoff?: number) {
    const stroke: Stroke = { color: tool === 'eraser' ? null : color, width, points: [point] }
    active = { kind: 'stroke', stroke, filter: createPointFilter(point, now, minCutoff) }
    applyBrush(ink.ctx, stroke, paperPattern)
    drawDot(ink.ctx, stroke)
    compose(lastSegmentBounds(stroke))
  }

  function begin(point: Point, tool: ActiveTool, now: number, minCutoff?: number) {
    end()
    endNote()
    if (tool.tool === 'text') {
      active = { kind: 'text', start: point, note: noteAt(point), moved: false, tool }
    } else if (isShapeTool(tool.tool)) {
      const from = snapToGrid(point)
      const shape: Shape = {
        kind: tool.tool,
        from,
        to: from,
        color: tool.color,
        width: tool.width,
      }
      active = { kind: 'shape', shape, raw: point, filter: createPointFilter(point, now, minCutoff) }
    } else {
      const note = tool.tool === 'eraser' ? noteAt(point) : null
      if (!note) return beginStroke(point, tool, now, minCutoff)
      active = { kind: 'spent' }
      setNote(note.id, null)
      commit({ kind: 'note', id: note.id, before: note, after: null })
      compose()
    }
  }

  function extendStroke({ stroke, filter }: Extract<Action, { kind: 'stroke' }>, raw: Point, now: number) {
    const { points } = stroke
    const point = filter(raw, now)
    const last = points[points.length - 1]
    if (Math.hypot(point.x - last.x, point.y - last.y) < MIN_POINT_DISTANCE) return
    points.push(point)
    drawLastSegment(ink.ctx, stroke)
    compose(lastSegmentBounds(stroke))
  }

  /** La vista previa solo se pinta en `view`; la tinta no cambia hasta soltar. */
  function extendShape(action: Extract<Action, { kind: 'shape' }>, raw: Point, now: number) {
    action.raw = raw
    moveShapeEnd(action.shape, action.filter(raw, now))
  }

  function moveShapeEnd(shape: Shape, point: Point) {
    const to = snapToGrid(point, shape.to)
    if (to.x === shape.to.x && to.y === shape.to.y) return
    compose(shapeBounds(shape))
    shape.to = to
    drawShape(view.ctx, shape)
  }

  function dragNote(action: Extract<Action, { kind: 'text' }>, raw: Point) {
    const { start, note } = action
    const dx = raw.x - start.x
    const dy = raw.y - start.y
    if (!action.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    action.moved = true
    if (!note) return
    const current = notes.get(note.id) ?? note
    const { x, y } = snapToGrid({ x: note.x + dx, y: note.y + dy }, current)
    if (x === current.x && y === current.y) return
    const moved = { ...note, x, y }
    // Dentro del lienzo de verdad, para que al volver a tomarla no salte.
    const box = noteBounds(moved)
    setNote(note.id, { ...moved, x: box.x, y: box.y })
    compose(noteBounds(current))
    compose(box)
  }

  function extend(raw: Point, now: number) {
    if (active?.kind === 'stroke') extendStroke(active, raw, now)
    else if (active?.kind === 'shape') extendShape(active, raw, now)
    else if (active?.kind === 'text') dragNote(active, raw)
  }

  /** Cierra la acción del gatillo y la añade al historial. */
  function end() {
    if (!active) return
    const action = active
    active = null
    if (action.kind === 'stroke') {
      const { stroke } = action
      if (stroke.points.length > 1) {
        drawTail(ink.ctx, stroke)
        compose(lastSegmentBounds(stroke))
      }
      commit({ kind: 'stroke', stroke })
    } else if (action.kind === 'shape') {
      const { shape, raw } = action
      // El filtro va un poco atrás de la mano: al soltar cuenta el punto real.
      moveShapeEnd(shape, raw)
      if (isEmptyShape(shape)) return
      drawShape(ink.ctx, shape)
      compose(shapeBounds(shape))
      commit({ kind: 'shape', shape })
    } else if (action.kind === 'text' && action.note) {
      const { id } = action.note
      const after = notes.get(id) ?? null
      if (after !== action.note) commit({ kind: 'note', id, before: action.note, after })
    }
  }

  /** Al soltar el gatillo: con el texto, un toque sin arrastrar abre la nota. */
  function release() {
    const action = active
    end()
    if (action?.kind === 'text' && !action.moved) startNote(action)
  }

  function startNote({ note, start, tool }: Extract<Action, { kind: 'text' }>) {
    const id = note?.id ?? nextNoteId++
    editing = { id, before: note }
    setNote(id, note ?? { id, ...snapToGrid(start), text: '', color: tool.color, size: tool.width })
    writing.set({ active: true })
    compose()
  }

  const noteText = () => (editing && notes.get(editing.id)?.text) ?? ''

  /** Cambia el texto completo de la nota que se está escribiendo. */
  function typeNote(text: string) {
    const current = editing && notes.get(editing.id)
    if (!editing || !current) return
    const next = { ...current, text }
    if (!fitsOnBoard(next)) return
    setNote(editing.id, next)
    compose()
  }

  function endNote() {
    if (!editing) return
    const { id, before } = editing
    const note = notes.get(id)
    editing = null
    writing.set({ active: false })
    const text = note?.text.trim() ?? ''
    if (!note || text === (before?.text ?? '')) {
      setNote(id, before)
    } else {
      // Borrar todo el texto de una nota la quita.
      const { x, y } = noteBounds({ ...note, text })
      const after = text ? { ...note, text, x, y } : null
      setNote(id, after)
      commit({ kind: 'note', id, before, after })
    }
    compose()
  }

  /** Devuelve `false` si no había nada que deshacer. */
  function undo() {
    end()
    endNote()
    const operation = history.pop()
    if (!operation) return false
    if (operation.kind === 'note') {
      setNote(operation.id, operation.before)
    } else {
      if (operation.kind === 'clear') for (const note of operation.notes) setNote(note.id, note)
      ink.ctx.drawImage(base.canvas, 0, 0)
      for (const previous of history) drawInk(ink.ctx, previous)
    }
    compose()
    return true
  }

  /** Limpiar es una operación más del historial: se puede deshacer. */
  function clear() {
    end()
    endNote()
    if (history[history.length - 1]?.kind === 'clear') return
    const operation: Operation = { kind: 'clear', notes: [...notes.values()] }
    notes.clear()
    drawInk(ink.ctx, operation)
    commit(operation)
    compose()
  }

  const isDrawing = () => active !== null
  const isWriting = () => editing !== null

  return {
    texture,
    canvas: view.canvas,
    getRevision: () => revision,
    isDrawing,
    isWriting,
    useIsWriting: () => writing.use().active,
    noteText,
    begin,
    extend,
    end,
    release,
    typeNote,
    endNote,
    undo,
    clear,
  }
}

export const sketch = createSketch()
