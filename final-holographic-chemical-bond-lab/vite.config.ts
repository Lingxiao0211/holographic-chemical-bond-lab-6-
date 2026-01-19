import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Removed 'define' block. 
  // We no longer inject API_KEY into the browser bundle. 
  // The key will stay on the server (Vercel) only.
})