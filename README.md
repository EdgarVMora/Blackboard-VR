# Pizarra MR

Pizarrón flotante de realidad mixta para Meta Quest 3S, hecho con WebXR.

## Probar en la Mac

```bash
pnpm install --ignore-scripts
pnpm dev
```

Abre `https://localhost:5173` en Chrome, acepta el certificado local y pulsa **Entrar a MR**.
El emulador de Quest 3 ya viene incluido; no hace falta ninguna extensión.

## Probar en el Quest 3S

**Por Wi-Fi** (misma red, de confianza): ejecuta `pnpm dev:quest` y abre en Meta Quest Browser la
dirección `Network` que aparece en la terminal.

**Por cable** (no expone nada a la red; requiere modo desarrollador en el visor):

```bash
"/Applications/Meta VR Developer Hub.app/Contents/Resources/bin/adb" reverse tcp:5173 tcp:5173
pnpm dev
```

Después abre `https://localhost:5173` en el visor.

## Regenerar los modelos 3D

```bash
python3 -m venv .venv
.venv/bin/pip install --only-binary :all: -r scripts/requirements.txt
.venv/bin/python scripts/generate_tools_glb.py
```

Las reglas del proyecto están en [CLAUDE.md](CLAUDE.md).
