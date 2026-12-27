import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// WebXR solo funciona en contexto seguro (HTTPS o localhost).
// `pnpm dev` escucha solo en esta Mac; `pnpm dev:quest` abre el servidor a la red local.
export default defineConfig({
  plugins: [react(), basicSsl()],
  // Si el puerto está ocupado, falla en vez de cambiarlo sin avisar.
  server: { port: 5173, strictPort: true },
})
