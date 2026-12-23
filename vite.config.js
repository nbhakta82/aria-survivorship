import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// The prototype site. VITE_BASE sets the public path, e.g. /aria-survivorship/
export default defineConfig({
  base: process.env.VITE_BASE || './',
  plugins: [vue()],
  // A work folder uses the packages of the main folder: allow the local preview to read their fonts there
  server: { fs: { allow: [import.meta.dirname.split(/[\\/]\.worktrees[\\/]/)[0]] } },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js']
  }
})
