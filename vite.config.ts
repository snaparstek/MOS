import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The front-end talks to /api. In local development that is scripts/dev-server.ts on port 8788.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8788' } },
  build: { outDir: 'dist' },
});
