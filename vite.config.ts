import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: [
      'three',
      'three/examples/jsm/controls/OrbitControls.js',
      'three/examples/jsm/loaders/GLTFLoader.js',
    ],
  },
  server: {
    port: 5173,
    host: true,
    watch: {
      ignored: ['**/android/**', '**/ios/**', '**/dist/**'],
    },
    proxy: {
      '/api/al-omana': {
        target: 'https://al-omana.net',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/al-omana/, ''),
      },
    },
  },
  build: {
    sourcemap: false,
    cssCodeSplit: true,
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('react-dom') ||
              id.includes('react-router') ||
              /[\\/]react[\\/]/.test(id)
            ) {
              return 'react-vendor';
            }
            if (id.includes('three/examples/jsm')) return 'three-addons';
            if (id.includes('three')) return 'three-core';
            if (id.includes('framer-motion')) return 'motion';
            if (id.includes('lucide-react')) return 'icons';
            if (id.includes('@supabase')) return 'supabase';
            if (id.includes('recharts') || id.includes('d3-')) return 'charts';
            if (id.includes('leaflet')) return 'maps';
            if (id.includes('qrcode')) return 'qr';
          }
        },
      },
    },
  },
});
