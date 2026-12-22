import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// The prototype site. VITE_BASE sets the public path, e.g. /aria-survivorship/
export default defineConfig({
  base: process.env.VITE_BASE || './',
  plugins: [vue()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js']
  }
})
