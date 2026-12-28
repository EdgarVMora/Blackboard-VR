import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Group } from 'three'
import { applyCase, pressKey, startWriting, useKeyboardMode } from '../drawing/noteWriter'
import { getInputSource, pulse } from '../lib/haptics'
import { createKeyboardTexture } from './canvasTextures'
import { useContactSurface } from './contactSurfaces'
import { GrabHandle, type GrabTarget } from './GrabHandle'
import { KEYBOARD_PAGES, type PlacedKey } from './keyboardLayout'
import { placeKeyboard } from './keyboardPlacement'
import { COLORS, HANDLE, KEYBOARD } from './spatialTokens'

const REPEAT_DELAY_MS = 450
const REPEAT_MS = 80
const CONTACT_AREA = { width: KEYBOARD.width, height: KEYBOARD.height }
const isBackspace = ({ key }: PlacedKey) => 'action' in key && key.action === 'backspace'

/**
 * Teclado propio. El del Quest no sirve dentro de MR: el navegador (v158) avisa de
 * las pulsaciones pero no dice qué tecla fue ni entrega el texto.
 *
 * Es un solo plano con una textura: la tecla se calcula por la posición del rayo.
 */
export function NoteKeyboard({ grabTargetRef }: { grabTargetRef: GrabTarget }) {
  const root = useRef<Group>(null)
  const mode = useKeyboardMode()
  const keys = mode.symbols ? KEYBOARD_PAGES.symbols : KEYBOARD_PAGES.letters
  /** Tecla apuntada por cada control: se puede escribir con las dos manos. */
  const [hovered, setHovered] = useState<Record<number, string>>({})
  const erasing = useRef<{ pointer: number; next: number } | null>(null)

  useContactSurface(root, CONTACT_AREA)
  useEffect(startWriting, [])
  useLayoutEffect(() => {
    if (root.current) placeKeyboard(root.current)
  }, [])

  const texture = useMemo(() => {
    const isActive = ({ key }: PlacedKey) =>
      'action' in key &&
      ((key.action === 'shift' && mode.shift) || (key.action === 'accent' && mode.accent))
    return createKeyboardTexture(
      keys.map((placed) => ({
        ...placed,
        text: 'char' in placed.key ? applyCase(placed.key.char, mode) : placed.label,
        active: isActive(placed),
        primary: 'action' in placed.key && placed.key.action === 'done',
      })),
    )
  }, [keys, mode])
  useEffect(() => () => texture.dispose(), [texture])

  useFrame(() => {
    if (!erasing.current || performance.now() < erasing.current.next) return
    erasing.current.next = performance.now() + REPEAT_MS
    pressKey({ action: 'backspace' })
  })

  const keyAt = ({ uv }: ThreeEvent<PointerEvent>) => {
    if (!uv) return undefined
    const x = (uv.x - 0.5) * KEYBOARD.width
    const y = (uv.y - 0.5) * KEYBOARD.height
    const half = KEYBOARD.pitch / 2
    // Sin huecos muertos: el espacio entre teclas cuenta para la más cercana.
    return keys.find(
      (key) =>
        Math.abs(x - key.x) <= (key.width + KEYBOARD.gap) / 2 && Math.abs(y - key.y) <= half,
    )
  }

  const stopErasing = ({ pointerId }: ThreeEvent<PointerEvent>) => {
    if (erasing.current?.pointer === pointerId) erasing.current = null
  }

  const setHover = (pointer: number, key?: PlacedKey) =>
    setHovered((current) => {
      const next = { ...current }
      if (key) next[pointer] = key.id
      else delete next[pointer]
      return next
    })

  const onPointerMove = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    const key = keyAt(event)
    if (!key || !isBackspace(key)) stopErasing(event)
    if (hovered[event.pointerId] === key?.id) return
    setHover(event.pointerId, key)
    if (key) pulse(getInputSource(event))
  }

  const onPointerLeave = (event: ThreeEvent<PointerEvent>) => {
    stopErasing(event)
    setHover(event.pointerId)
  }

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    const key = keyAt(event)
    if (!key || event.button !== 0) return
    if (isBackspace(key)) {
      erasing.current = { pointer: event.pointerId, next: performance.now() + REPEAT_DELAY_MS }
    }
    pulse(getInputSource(event), 25, 0.6)
    pressKey(key.key)
  }

  return (
    <group ref={root} name="note-keyboard">
      <GrabHandle
        y={-KEYBOARD.height / 2 - HANDLE.hitHeight / 2}
        target={root}
        grabTargetRef={grabTargetRef}
      />
      <mesh
        pointerEventsType={{ deny: 'grab' }}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onPointerDown={onPointerDown}
        onPointerUp={stopErasing}
        onPointerCancel={stopErasing}
      >
        <planeGeometry args={[KEYBOARD.width, KEYBOARD.height]} />
        <meshBasicMaterial map={texture} />
      </mesh>
      {keys
        .filter(({ id }) => Object.values(hovered).includes(id))
        .map(({ id, x, y, width }) => (
          <mesh key={id} position={[x, y, 0.002]} raycast={() => null}>
            <planeGeometry args={[width, KEYBOARD.pitch - KEYBOARD.gap]} />
            <meshBasicMaterial color={COLORS.selected} transparent opacity={0.3} depthWrite={false} />
          </mesh>
        ))}
    </group>
  )
}
