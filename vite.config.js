import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Acepta tanto VITE_* como NEXT_PUBLIC_* (las variables que pide Vercel/Supabase)
export default defineConfig({
  plugins: [react(), tailwindcss()],
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  // `npm run dev:api` + `npm run server`: la API corre en :3000
  server: { proxy: { '/api': 'http://localhost:3000' } },
})
