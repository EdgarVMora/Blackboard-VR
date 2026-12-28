import { CanvasTexture, SRGBColorSpace } from 'three'
import { drawShape, type ShapeKind } from '../drawing/shapes'
import type { PlacedKey } from './keyboardLayout'
import { BOARD, COLORS, KEYBOARD } from './spatialTokens'

export function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('El navegador no permite crear un canvas 2D')
  return { canvas, ctx }
}

function toTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  // Mantiene nítido el texto cuando se mira en ángulo.
  texture.anisotropy = 4
  return texture
}

/** Papel suave con puntos, al estilo de una pizarra de Canva. */
export function drawPaper(ctx: CanvasRenderingContext2D) {
  const { textureWidth: w, textureHeight: h, dotStepPx: step, dotRadiusPx: radius } = BOARD
  ctx.fillStyle = COLORS.board
  ctx.fillRect(0, 0, w, h)

  ctx.fillStyle = COLORS.dot
  ctx.beginPath()
  for (let x = step / 2; x < w; x += step) {
    for (let y = step / 2; y < h; y += step) {
      ctx.moveTo(x + radius, y)
      ctx.arc(x, y, radius, 0, Math.PI * 2)
    }
  }
  ctx.fill()
}

/** Etiqueta de botón, con dibujo si es una figura. Usa la fuente del sistema para no descargar nada de terceros. */
export function createLabelTexture(label: string, icon?: ShapeKind) {
  const { canvas, ctx } = createCanvas(256, 256)
  if (icon) {
    const [from, to] = [{ x: 72, y: 140 }, { x: 184, y: 52 }]
    drawShape(ctx, { kind: icon, from, to, color: COLORS.label, width: 12 })
  }
  ctx.fillStyle = COLORS.label
  ctx.font = `600 ${icon ? 46 : 58}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 128, icon ? 202 : 128, 236)
  return toTexture(canvas)
}

export function createStatusTexture(text: string) {
  const { canvas, ctx } = createCanvas(1024, 128)
  ctx.fillStyle = COLORS.tray
  ctx.fillRect(0, 0, 1024, 128)
  ctx.fillStyle = COLORS.label
  ctx.font = '600 68px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 512, 66, 980)
  return toTexture(canvas)
}

type KeyFace = PlacedKey & { text: string; active: boolean; primary: boolean }

export function createKeyboardTexture(keys: KeyFace[]) {
  const pxPerMeter = 2000
  const { canvas, ctx } = createCanvas(KEYBOARD.width * pxPerMeter, KEYBOARD.height * pxPerMeter)
  ctx.fillStyle = COLORS.tray
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const height = (KEYBOARD.pitch - KEYBOARD.gap) * pxPerMeter
  for (const { x, y, width: keyWidth, text, active, primary } of keys) {
    const width = keyWidth * pxPerMeter
    const centerX = canvas.width / 2 + x * pxPerMeter
    const centerY = canvas.height / 2 - y * pxPerMeter
    const highlighted = active || primary
    ctx.fillStyle = highlighted ? COLORS.selected : COLORS.button
    ctx.fillRect(centerX - width / 2, centerY - height / 2, width, height)
    ctx.fillStyle = highlighted ? COLORS.button : COLORS.label
    ctx.font = `600 ${[...text].length > 1 ? 40 : 60}px system-ui, sans-serif`
    ctx.fillText(text, centerX, centerY, width - 12)
  }
  return toTexture(canvas)
}
