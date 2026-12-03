import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Built assets use relative paths (dist/index.html references ./assets/...), so it works from any subfolder or opened directly
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
})
