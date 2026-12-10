import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: {
    format: 'es',
  },
  build: {
    // @pkmn/randoms and ai.worker contain Showdown's data tables in lazy/worker chunks (~6.5–7.5 MB)
    // while the main UI entry chunk stays ~350 kB.
    chunkSizeWarningLimit: 8000,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@pkmn/randoms')) return 'pkmn-randoms';
          if (id.includes('@pkmn/sim')) return 'pkmn-sim';
          if (id.includes('@pkmn/dex') || id.includes('@pkmn/data')) return 'pkmn-dex';
        },
      },
    },
  },
})
