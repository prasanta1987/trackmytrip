import fs from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function readSwCacheVersion() {
  try {
    const swText = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf-8')
    const match = swText.match(/CACHE_NAME\s*=\s*['"]([^'"]+)['"]/)
    if (match?.[1]) {
      const verMatch = match[1].match(/v?(\d+\.\d+\.\d+(?:[-+.\w]*)?)$/)
      if (verMatch?.[1]) return verMatch[1]
    }
  } catch {
    // Fallback to package.json below.
  }
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8'))
    return pkg.version || '1.0.0'
  } catch {
    return '1.0.0'
  }
}

const appVersion = readSwCacheVersion()

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion),
  },
  plugins: [react(), tailwindcss(), ...(command === 'serve' ? [basicSsl()] : [])],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
}))
