import { BUTTON, COLORS, TRAY } from './spatialTokens'
import { TrayButton } from './TrayButton'

type ButtonSpec = { label: string; swatch?: string }

/** Grupos de izquierda a derecha. Limpiar y Guardar quedan aislados al final. */
const GROUPS: ButtonSpec[][] = [
  [{ label: 'Lápiz' }, { label: 'Pluma' }, { label: 'Plumón' }, { label: 'Borrador' }],
  [
    { label: 'Negro', swatch: '#1F2328' },
    { label: 'Azul', swatch: '#1D6FE0' },
    { label: 'Naranja', swatch: '#D97706' },
    { label: 'Rojo', swatch: '#D93A32' },
  ],
  [{ label: 'Limpiar' }, { label: 'Guardar' }],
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
  return (
    <group name="tool-tray" position={[0, TRAY.y, TRAY.z]} rotation-x={-TRAY.tilt}>
      <mesh>
        <planeGeometry args={[TRAY.width, TRAY.height]} />
        <meshBasicMaterial color={COLORS.tray} />
      </mesh>
      {BUTTONS.map((button) => (
        <TrayButton key={button.label} {...button} />
      ))}
    </group>
  )
}
