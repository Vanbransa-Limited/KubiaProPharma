import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function packageChunkName(id) {
  const parts = id.split('node_modules/')[1]?.split(/[\\/]/) || []
  if (!parts.length) return undefined
  const name = parts[0].startsWith('@') ? `${parts[0]}-${parts[1]}` : parts[0]
  return `vendor-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('/dom-helpers/') || id.includes('/detect-node-es/') || id.includes('/micromark-util-encode/')) return undefined
          if (id.includes('/firebase/') || id.includes('/@firebase/')) return packageChunkName(id)
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router/') || id.includes('/react-router-dom/') || id.includes('/scheduler/')) return 'vendor-react'
          if (id.includes('/@radix-ui/')) return 'vendor-radix'
          if (id.includes('/lucide-react/')) return 'vendor-icons'
          if (id.includes('/recharts/')) return 'vendor-charts'
          if (id.includes('/jspdf/')) return 'vendor-jspdf'
          if (id.includes('/html2canvas/')) return 'vendor-html2canvas'
          if (id.includes('/dompurify/')) return 'vendor-dompurify'
          if (id.includes('/moment/')) return 'vendor-date'
          if (id.includes('/lodash/')) return 'vendor-lodash'
          if (id.includes('/three/')) return 'vendor-three'
          if (id.includes('/@stripe/') || id.includes('/stripe/')) return 'vendor-stripe'
          if (id.includes('/react-quill/') || id.includes('/quill/')) return 'vendor-editor'
          if (id.includes('/framer-motion/')) return 'vendor-motion'
          if (id.includes('/react-leaflet/') || id.includes('/leaflet/')) return 'vendor-maps'
          if (id.includes('/date-fns/')) return 'vendor-date-fns'
          if (id.includes('/@tanstack/')) return 'vendor-tanstack'
          if (id.includes('/@hello-pangea/')) return 'vendor-dnd'
          if (id.includes('/zod/')) return 'vendor-zod'
          return packageChunkName(id)
        },
      },
    },
  },
});
