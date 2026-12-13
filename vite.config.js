import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import netlify from '@netlify/vite-plugin'

export default defineConfig(({ mode }) => {
  // Disponibiliza o .env.local para a função do servidor (não vai para o navegador).
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''))
  return { plugins: [react(), netlify({ edgeFunctions: { enabled: false } })] };
})
