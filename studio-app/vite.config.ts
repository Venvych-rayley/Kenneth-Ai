import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Root path for browser-based development previews; repository path for GitHub Pages builds.
  base: command === 'build' ? '/Kenneth-Ai/' : '/',
}))
