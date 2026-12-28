# CLAUDE.md — Pizarra MR (Meta Quest 3S / WebXR)

## Objetivo del proyecto
Aplicación ligera de Realidad Mixta (MR) en WebXR para Meta Quest 3S que permite bocetar ideas sobre un pizarrón flotante claro con puntos tipo Canva usando los controles Touch Plus, alternar a modo oscuro opcional y guardar los bocetos como PNG en Supabase Storage + tabla de metadatos en Postgres (capa gratuita) para que agentes de IA los consuman después.

## Stack y Reglas Obligatorias
- **Stack:** Vite + React + TypeScript + Three.js + `@react-three/fiber` + `@react-three/drei` + `@react-three/xr` + `@supabase/supabase-js`.
- **Gestor de paquetes:** Usar EXCLUSIVAMENTE `pnpm` (nunca `npm`).
- **Seguridad:** No instalar paquetes nuevos sin listar primero su nombre exacto, propósito y repositorio oficial. Usar `--ignore-scripts` al instalar y validar con `pnpm audit`. `pnpm-workspace.yaml` bloquea versiones con menos de 3 días de publicadas (`minimumReleaseAge`); no saltarse esa espera.
- **Mínimo privilegio en WebXR:** `src/lib/xrStore.ts` desactiva malla de la habitación, planos, anclas y manos. Activar un permiso solo si una función lo necesita.
- **Red local:** `pnpm dev` escucha solo en la Mac. `pnpm dev:quest` abre el servidor a toda la red: usarlo solo en Wi-Fi de confianza y cerrarlo al terminar.
- **Una sola copia de Three.js:** al actualizar `three`, actualizar también los `overrides` de `pnpm-workspace.yaml`.
- **Sin Blender:** Todos los assets 3D (`.glb`) se generan por código con Python (`trimesh` + `numpy`) en `scripts/generate_tools_glb.py` y se validan con `pnpm exec gltf-transform inspect`.
- **Rendimiento objetivo:** 72–90 Hz estables en Meta Quest 3S standalone (navegador Meta Quest Browser). Cero shaders pesados, cero post-procesado costoso.

## Arquitectura Espacial y Spatial Tokens (unidades en metros)
- **Zona Media (Lienzo principal):** Posición `[0, 1.35, -1.25]` en escritorio; en MR la altura se ajusta al entrar a `-10°` de los ojos, para usarla de pie o sentado, tamaño `1.20 m × 0.75 m` (ratio 16:10). Respaldado por un `<canvas>` HTML5 offscreen de `1920 × 1200 px` proyectado como `CanvasTexture`.
  - Paleta confortable: fondo papel suave `#F2F2EE` con puntos `#B9BDC2` cada 3 cm, estilo pizarra de Canva (elegido tras probarlo en el visor). Las tintas deben contrastar con el papel. Nunca blanco puro `#FFFFFF`.
- **Zona Cercana (Bandeja de herramientas):** Flota `0.10 m` debajo del borde inferior del lienzo, inclinada `25°` hacia el usuario, tamaño `1.10 m × 0.20 m`, en dos filas: arriba las herramientas, abajo colores y acciones.
  - Tamaño mínimo de botones: `0.06 m × 0.06 m`.
  - Separar **Guardar en Supabase** y **Limpiar** en el extremo derecho para evitar clics accidentales.
- **Grab Handle:** Barra de `0.30 m × 0.03 m` debajo del marco para arrastrar/reposicionar el pizarrón completo sin rayar el lienzo. El teclado de notas tiene la suya; su lugar se recuerda respecto a la pizarra.
- **Microinteracciones:** Hover en `150–200 ms` (escala `1.0 → 1.08`), pulso háptico corto (`15 ms`) al hacer hover en UI.

## Mapa de Controles (Meta Quest Touch Plus)
El usuario es **zurdo**: la mano que dibuja es la izquierda por defecto. El botón **Zurdo / Diestro** de la bandeja lo cambia y se recuerda. Nunca escribir `left` o `right` fijos en el código: usar `src/lib/handedness.ts`.

**Mano que dibuja** (izquierda si es zurdo)
- **Trigger:** Dibujar sobre el lienzo / Clic en UI.
- **Grip:** Borra mientras se mantiene presionado, sin usar el gatillo; al soltar regresa a la herramienta activa.
- **Grip sobre Grab Handle:** Mover y rotar el pizarrón (nunca se ladea). Con el joystick arriba / abajo se aleja / acerca. Su lugar se recuerda respecto a la cabeza del usuario.
- **Joystick Izquierda / Derecha:** Ciclar herramienta en el orden de la bandeja (`pencil` → `pen` → `marker` → figuras → `text`), un cambio por movimiento. Borrador y Mover solo se eligen en la bandeja; desde ellos, el joystick regresa a la última herramienta.
- **Joystick Arriba / Abajo:** Grosor ±5 px (de 5 a 100, por herramienta; las figuras lo comparten) o tamaño de letra (de 25 a 100); se repite al mantenerlo.
- **Botón de abajo (X / A):** Deshacer.
- **Botón de arriba (Y / B):** Alternar Passthrough ↔ fondo oscuro de concentración.

**La otra mano**
- **Botón de arriba / abajo:** Acercar / alejar el zoom del lienzo (100, 150, 200, 300 %) hacia donde apunta el rayo.
- **Joystick:** Desplazar el lienzo cuando hay zoom.

El zoom solo cambia la parte visible de la textura: no redibuja y el PNG siempre se guarda completo.

## Reglas de Assets 3D (`public/assets/models/`)
- Archivos: `pencil.glb`, `pen.glb`, `marker.glb`, `eraser.glb`.
- Pivote exacto en `(0, 0, 0)` en la punta; cuerpo extendido hacia `+Z` (apuntando hacia `-Z` del rayo WebXR).
- Máximo 300 triángulos por modelo y `< 30 KB` cada uno. Material de acento nombrado `AccentColor`.

## Historial de trazos (Hito 2)
- Guardar los trazos como datos (puntos, color, grosor), nunca como copias del canvas: 30 copias de 1920 × 1200 ocupan ~276 MB.
- Al superar 30 pasos, fijar lo más antiguo en un canvas base, pero solo hasta la primera figura: las figuras y lo que va encima siguen siendo datos para poder moverlas.
- Al deshacer o mover, repintar solo la zona afectada.
- El borrador repinta el papel con sus puntos (patrón), así basta un solo lienzo opaco.
- **Limpiar** es una operación más del historial: se puede deshacer.
- Subir la textura a la GPU como máximo una vez por frame y solo si cambió.

## Tocar la pizarra (rayo de lejos, contacto de cerca)
- El cambio es automático y por control: a menos de `5 cm` de una superficie, la punta de la herramienta sustituye al rayo. Tocar equivale al gatillo, que de cerca no hace nada.
- La mano puede hundirse hasta `4 cm` sin cortar el trazo; la herramienta se dibuja apoyada en la superficie. Al pasarse, el trazo termina y desaparecen la herramienta y el puntero hasta **salir por completo** hacia delante.
- Las distancias viven en `CONTACT` (`src/scene/contactSurfaces.ts`). Todo plano que se pueda tocar se registra con `useContactSurface`.
- En la pizarra solo pinta la mano que dibuja; la bandeja y el teclado aceptan ambas. En la bandeja, un toque pulsa un solo botón aunque se deslice.
- De cerca, el grip borra solo donde se toca.
- **Acercar / Alejar** (`boardReach.ts`) trae la pizarra a `0.5 m` y la regresa a donde estaba. Cada distancia recuerda su propio lugar.

## Figuras y texto
- **Figuras** (línea, flecha, rectángulo, círculo): se arrastran de extremo a extremo y se ajustan a media celda de la cuadrícula (24 px = 1.5 cm). La vista previa no toca la tinta hasta soltar.
- **Mover:** se toma una figura por su línea (a menos de 24 px) o, si es cerrada, por dentro; también mueve notas. Avanza en pasos de media celda, queda encima de lo demás y conserva lo que se le había borrado. Los trazos a mano no se mueven.
- **Texto:** un toque crea una nota; tocar una nota existente la edita (borrar todo su texto la quita); arrastrarla la mueve; empezar a borrar sobre ella la quita. Todo se puede deshacer.
- Las notas son objetos sobre la tinta, no píxeles. Tiñen el papel (`multiply`) para no tapar lo dibujado.
- Se escribe con un **teclado propio** (`NoteKeyboard.tsx`), que sustituye a la bandeja mientras se edita. No usar el del sistema: medido en el visor (navegador v158), dentro de MR sus teclas llegan como `Unidentified` y sin texto, aunque la guía de Meta diga lo contrario.
- Al escribir, el botón de deshacer quita la última letra.
- Tres capas: `base` (tinta fija), `ink` (tinta actual) y `view` (tinta + notas; es la que se ve y se exporta). Actualizar solo la zona que cambió.

## Persistencia (Supabase)
- Variables de entorno en `.env.local` (nunca commitear): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Todo lo que empieza con `VITE_` queda **público** dentro de la app. Solo va la clave `sb_publishable_…`; nunca la `sb_secret_…` ni `service_role`.
- **Un solo usuario:** entrar con correo y contraseña, con el registro de usuarios nuevos desactivado en Supabase.
- **RLS obligatorio** en la tabla `sketches` y políticas en el bucket antes de la primera subida. La clave pública no protege nada por sí sola.
- Bucket `sketches` **privado**. Guardar en la tabla la ruta (`image_path`), no una URL pública; generar URLs firmadas y temporales para los agentes.
- Exportar con `<canvas>.toBlob('image/png')`, subir el archivo y crear el registro (`id`, `created_at`, `image_path`, `title`).
- Si el archivo sube pero el registro falla, tratarlo como error y conservar la copia local.
- **Primero local, luego la nube:** cada boceto se guarda en `IndexedDB` y se borra de ahí solo cuando imagen y ficha ya están en Supabase. Lo pendiente se reintenta al iniciar sesión, al volver la conexión y al reabrir la app.
- Repetir una subida nunca duplica: el `id` se crea en el visor y la ruta es `<user_id>/<id>.png`.
- Los cambios de base de datos van en `supabase/migrations/`, nunca a mano sin dejar el archivo.
- Las pruebas automáticas usan un Supabase simulado, no el proyecto real.

## Verificación antes de dar un hito por terminado
1. `pnpm build`, `pnpm lint` y `pnpm audit` (sin `high` ni `critical`).
2. Entrar a MR en el emulador (`pnpm dev` en Chrome) sin errores en consola.
3. Probar en el Quest 3S real: el emulador no mide rendimiento ni comodidad.
