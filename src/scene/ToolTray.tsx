import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import type { ShapeKind } from '../drawing/shapes'
import { sketch } from '../drawing/sketch'
import type { Tool } from '../drawing/tools'
import { INK_COLORS, selectColor, selectTool, useActiveTool } from '../drawing/toolStore'
import { toggleDrawingHand, useDrawingHand, type Hand } from '../lib/handedness'
import { saveSketch } from '../saving/saveSketch'
import { toggleReach, useReach, type Reach } from './boardReach'
import { useContactSurface } from './contactSurfaces'
import { BUTTON, COLORS, TRAY } from './spatialTokens'
import { BUTTON_Z, TrayButton } from './TrayButton'

const CONTACT_AREA = { width: TRAY.width, height: TRAY.height, z: BUTTON_Z, pressOnce: true }

type ButtonSpec = {
  label: string
  tool?: Tool
  swatch?: string
  icon?: ShapeKind
  /** Sin acción, el botón se muestra desactivado. */
  onPress?: () => void
}

const toolButton = (label: string, tool: Tool): ButtonSpec => ({
  label,
  tool,
  onPress: () => selectTool(tool),
})

const shapeButton = (label: string, icon: ShapeKind): ButtonSpec => ({
  ...toolButton(label, icon),
  icon,
})

/** Arriba, con qué se dibuja; abajo, colores y acciones. Limpiar y Guardar van aislados. */
const getRows = (hand: Hand, reach: Reach): ButtonSpec[][][] => [
  [
    [
      toolButton('Lápiz', 'pencil'),
      toolButton('Pluma', 'pen'),
      toolButton('Plumón', 'marker'),
      toolButton('Borrador', 'eraser'),
    ],
    [
      shapeButton('Línea', 'line'),
      shapeButton('Flecha', 'arrow'),
      shapeButton('Rectángulo', 'rectangle'),
      shapeButton('Círculo', 'ellipse'),
    ],
    [toolButton('Texto', 'text'), toolButton('Mover', 'move')],
  ],
  [
    Object.entries(INK_COLORS).map(([label, swatch]) => ({
      label,
      swatch,
      onPress: () => selectColor(swatch),
    })),
    [
      { label: 'Deshacer', onPress: () => sketch.undo() },
      { label: hand === 'left' ? 'Zurdo' : 'Diestro', onPress: toggleDrawingHand },
      { label: reach === 'near' ? 'Alejar' : 'Acercar', onPress: toggleReach },
    ],
    [{ label: 'Limpiar', onPress: sketch.clear }, { label: 'Guardar', onPress: saveSketch }],
  ],
]

/** Reparte los grupos a lo ancho de la bandeja, con el mismo espacio entre ellos. */
function layoutRow(groups: ButtonSpec[][], y: number) {
  const groupWidth = (group: ButtonSpec[]) =>
    group.length * BUTTON.size + (group.length - 1) * BUTTON.gap
  const used = groups.reduce((total, group) => total + groupWidth(group), 0)
  const groupGap = (TRAY.contentWidth - used) / (groups.length - 1)
  let left = -TRAY.contentWidth / 2
  return groups.flatMap((group) => {
    const start = left + BUTTON.size / 2
    left += groupWidth(group) + groupGap
    return group.map((spec, i) => ({ ...spec, x: start + i * (BUTTON.size + BUTTON.gap), y }))
  })
}

const ROW_Y = (BUTTON.size + BUTTON.rowGap) / 2

const layout = (hand: Hand, reach: Reach) =>
  getRows(hand, reach).flatMap((groups, row) => layoutRow(groups, row === 0 ? ROW_Y : -ROW_Y))

export function ToolTray() {
  const { tool, color } = useActiveTool()
  const hand = useDrawingHand()
  const reach = useReach()
  const root = useRef<Group>(null)
  useContactSurface(root, CONTACT_AREA)
  const buttons = useMemo(() => layout(hand, reach), [hand, reach])
  return (
    <group ref={root} name="tool-tray" position={[0, TRAY.y, TRAY.z]} rotation-x={-TRAY.tilt}>
      {/* Los huecos también cuentan como bandeja: el rayo no pasa a través. */}
      <mesh pointerEventsType={{ deny: 'grab' }} onPointerMove={(event) => event.stopPropagation()}>
        <planeGeometry args={[TRAY.width, TRAY.height]} />
        <meshBasicMaterial color={COLORS.tray} />
      </mesh>
      {buttons.map(({ tool: buttonTool, ...button }) => (
        <TrayButton
          key={`${button.x},${button.y}`}
          {...button}
          selected={buttonTool ? buttonTool === tool : button.swatch === color}
        />
      ))}
    </group>
  )
}
