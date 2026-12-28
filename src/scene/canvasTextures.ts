import { CanvasTexture, SRGBColorSpace } from 'three'
import { BOARD, COLORS } from './spatialTokens'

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

/** Etiqueta de botón. Usa la fuente del sistema para no descargar nada de terceros. */
export function createLabelTexture(label: string) {
  const { canvas, ctx } = createCanvas(256, 256)
  ctx.fillStyle = COLORS.label
  ctx.font = '600 58px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 128, 128, 236)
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
