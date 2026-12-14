import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The React app lives in ./client. In development Vite proxies /api to the Express server,
// so the browser always talks to one origin and cookies work without CORS.
export default defineConfig({
  root: 'client',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
});
