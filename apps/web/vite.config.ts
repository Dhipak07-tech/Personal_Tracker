import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@daymark/shared': path.resolve(__dirname, '../../packages/shared/src'),
      '@daymark/database': path.resolve(__dirname, '../../packages/database/src')
    }
  },
  server: {
    port: 5173,
    host: true
  }
});

