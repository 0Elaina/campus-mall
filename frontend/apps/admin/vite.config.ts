import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiTarget = process.env.VITE_API_TARGET || 'http://localhost:8080'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler|use-sync-external-store)[\\/]/,
            },
            {
              name: 'charts-vendor',
              test: /node_modules[\\/](recharts|d3-|victory-vendor|@reduxjs)[\\/]/,
            },
            {
              name: 'ui-vendor',
              test: /node_modules[\\/](radix-ui|@radix-ui|lucide-react|framer-motion|motion-dom|motion-utils)[\\/]/,
            },
            {
              name: 'data-vendor',
              test: /node_modules[\\/](@tanstack|axios|zustand|zod|react-hook-form|@hookform)[\\/]/,
            },
            {
              name: 'markdown-vendor',
              test: /node_modules[\\/](react-markdown|remark-|micromark|mdast-|hast-|unist-|vfile|unified)[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/uploads': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
})
