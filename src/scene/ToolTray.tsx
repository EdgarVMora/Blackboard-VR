import { sketch } from '../drawing/sketch'
import {
  INK_COLORS,
  selectColor,
  selectTool,
  useActiveTool,
  type Tool,
} from '../drawing/toolStore'
import { BUTTON, COLORS, TRAY } from './spatialTokens'
import { TrayButton } from './TrayButton'

type ButtonSpec = {
  label: string
  tool?: Tool
  swatch?: string
  /** Sin acción, el botón se muestra desactivado. */
  onPress?: () => void
}

const toolButton = (label: string, tool: Tool): ButtonSpec => ({
  label,
  tool,
  onPress: () => selectTool(tool),
})

/** Grupos de izquierda a derecha. Limpiar y Guardar quedan aislados al final. */
const GROUPS: ButtonSpec[][] = [
  [
    toolButton('Lápiz', 'pencil'),
    toolButton('Pluma', 'pen'),
    toolButton('Plumón', 'marker'),
    toolButton('Borrador', 'eraser'),
  ],
  Object.entries(INK_COLORS).map(([label, swatch]) => ({
    label,
    swatch,
    onPress: () => selectColor(swatch),
  })),
  [{ label: 'Deshacer', onPress: () => sketch.undo() }],
  // Guardar se conecta en el Hito 4.
  [{ label: 'Limpiar', onPress: sketch.clear }, { label: 'Guardar' }],
]

function layout(groups: ButtonSpec[][]) {
  let cursor = 0
  const placed = groups.flatMap((group, groupIndex) =>
    group.map((spec, index) => {
      if (index > 0) cursor += BUTTON.gap
      else if (groupIndex > 0) cursor += BUTTON.groupGap
      const x = cursor + BUTTON.size / 2
      cursor += BUTTON.size
      return { ...spec, x }
    }),
  )
  return placed.map((button) => ({ ...button, x: button.x - cursor / 2 }))
}

const BUTTONS = layout(GROUPS)

export function ToolTray() {
  const { tool, color } = useActiveTool()
  return (
    <group name="tool-tray" position={[0, TRAY.y, TRAY.z]} rotation-x={-TRAY.tilt}>
      <mesh>
        <planeGeometry args={[TRAY.width, TRAY.height]} />
        <meshBasicMaterial color={COLORS.tray} />
      </mesh>
      {BUTTONS.map(({ tool: buttonTool, ...button }) => (
        <TrayButton
          key={button.label}
          {...button}
          selected={buttonTool ? buttonTool === tool : button.swatch === color}
        />
      ))}
    </group>
  )
}
