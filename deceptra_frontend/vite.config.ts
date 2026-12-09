import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              debugName: 'vendor-groups',
              name(moduleId) {
                if (
                  moduleId.includes('node_modules/three') ||
                  moduleId.includes('node_modules\\three')
                ) {
                  return 'three-vendor'
                }
                if (
                  moduleId.includes('node_modules/@supabase') ||
                  moduleId.includes('node_modules\\@supabase')
                ) {
                  return 'supabase-vendor'
                }
                return null
              },
            },
          ],
        },
      },
    },
  },
})
