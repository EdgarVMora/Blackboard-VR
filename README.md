<div align="center">

# Pizarra MR

**Un pizarrón flotante para dibujar tus ideas en tu propio cuarto, con un Meta Quest 3S.**

<img src="docs/pizarra.png" alt="Pizarrón claro con puntos: un foco, un recuadro con ondas y una palomita unidos por flechas, con tres notas amarillas. Debajo, la bandeja de herramientas y colores." width="760">

</div>

Funciona en el navegador del visor, sin instalar ninguna app. Ves tu habitación real y la pizarra flota en ella.

## Qué puedes hacer

- **Dibujar tocando la pizarra.** Te acercas, la punta del plumón la toca, el control vibra y pinta.
- **Dibujar de lejos** con un rayo y el gatillo. El cambio entre uno y otro es automático.
- **Trazar figuras** rectas: línea, flecha, rectángulo y círculo.
- **Mover figuras y notas** después de trazarlas.
- **Elegir entre ocho colores.**
- **Escribir notas** con un teclado flotante en español.
- **Mover la pizarra**, acercarla con un botón, hacer zoom y usar un fondo oscuro para concentrarte.
- **Guardar en la nube.** Sin internet, el boceto espera en el visor y se sube después.
- **Usarla con la izquierda o la derecha.**

## Controles

| Mano que dibuja | |
|---|---|
| Tocar la pizarra, o gatillo de lejos | Dibujar y pulsar botones |
| Grip (botón lateral) | Borrar |
| Grip sobre la barra gris | Mover la pizarra |
| Joystick ← → | Cambiar de herramienta |
| Joystick ↑ ↓ | Cambiar el grosor |
| Botón de abajo (X / A) | Deshacer |
| Botón de arriba (Y / B) | Fondo oscuro |

Con la otra mano, los botones acercan y alejan el zoom, y el joystick desplaza el dibujo.

La app empieza en modo zurdo. El botón **Zurdo / Diestro** lo cambia.

## Instalación

Necesitas [Node.js](https://nodejs.org) 22 y [pnpm](https://pnpm.io) 10.

```bash
git clone https://github.com/EdgarVMora/Blackboard-VR.git
cd Blackboard-VR
pnpm install --ignore-scripts
pnpm dev
```

Abre `https://localhost:5173` en Chrome, acepta el certificado local y pulsa **Entrar a MR**. No hace falta tener un visor: el emulador ya viene incluido.

### En el Meta Quest 3S

Ejecuta `pnpm dev:quest` y abre en el navegador del visor la dirección `Network` que aparece en la terminal. El visor y la computadora deben estar en la misma red, y conviene que sea de confianza.

<details>
<summary>Por cable, sin abrir nada a la red</summary>

Requiere el modo desarrollador del visor y [Meta Quest Developer Hub](https://developers.meta.com/horizon/documentation/unity/ts-mqdh/). En macOS:

```bash
"/Applications/Meta VR Developer Hub.app/Contents/Resources/bin/adb" reverse tcp:5173 tcp:5173
pnpm dev
```

Después abre `https://localhost:5173` en el visor.

</details>

## Guardar en la nube (opcional)

Sin este paso la app funciona igual y los bocetos se quedan en el navegador.

1. Crea un proyecto en [Supabase](https://supabase.com) y ejecuta [este SQL](supabase/migrations/20261227000000_sketches.sql) en su SQL Editor.
2. En **Authentication**, crea tu usuario y desactiva el registro de usuarios nuevos.
3. Copia `.env.example` a `.env.local` y complétalo:

   | Variable | Qué es |
   |---|---|
   | `VITE_SUPABASE_URL` | La dirección de tu proyecto |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | La clave que empieza con `sb_publishable_` |

4. Reinicia `pnpm dev` e inicia sesión en la página antes de entrar a MR.

Nunca pongas la clave `sb_secret_`: todo lo que empieza con `VITE_` queda visible dentro de la app.

## Cómo está hecha

```mermaid
flowchart LR
    A[Controles del Quest] -->|rayo o contacto| B[Motor de dibujo]
    B --> C[Pizarra 3D]
    B -->|PNG| D[Copia en el visor]
    D -->|con internet| E[Supabase]
```

[React](https://react.dev), [Three.js](https://threejs.org) y [React Three XR](https://github.com/pmndrs/xr) sobre WebXR, con TypeScript y Vite. Los modelos 3D se generan [con Python](scripts/generate_tools_glb.py), sin Blender.

Las medidas, los controles y las reglas del proyecto están en [CLAUDE.md](CLAUDE.md).

<details>
<summary>Regenerar los modelos 3D</summary>

```bash
python3 -m venv .venv
.venv/bin/pip install --only-binary :all: -r scripts/requirements.txt
.venv/bin/python scripts/generate_tools_glb.py
```

</details>

## Estado

Proyecto personal de aprendizaje, probado en un Meta Quest 3S a unos 89 FPS de 90. Más adelante: un estudio virtual.
