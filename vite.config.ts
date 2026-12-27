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
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          icons: ['lucide-react'],
          supabase: ['@supabase/supabase-js'],
          charts: ['recharts'],
          maps: ['leaflet'],
          three: ['three'],
        },
      },
    },
  },
});
