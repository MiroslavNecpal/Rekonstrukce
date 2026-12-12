import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Vlastný pevný port, aby sa appka nebila s inými projektmi na 5173.
// open: true → po `npm run dev` sa sama otvorí v prehliadači.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5280,
    strictPort: true,
    open: true,
  },
})
