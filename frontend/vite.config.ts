import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// AquaChile frontend — Vite + React + TS + Tailwind v4
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
})
