import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-router-dom') || id.includes('react-dom') || id.includes('/react/') || id.includes('\\react\\')) return 'vendor-react';
            if (id.includes('@mui/') || id.includes('@emotion/') || id.includes('@mui\\') || id.includes('@emotion\\')) return 'vendor-mui';
            if (id.includes('@vidstack/') || id.includes('@vidstack\\')) return 'vendor-vidstack';
            if (id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('@tanstack/react-query') || id.includes('@tanstack\\react-query') || id.includes('/axios/') || id.includes('\\axios\\')) return 'vendor-query';
          }
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});

