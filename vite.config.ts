import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In development and preview, /api is forwarded to the Django backend on port 8000.
// In production set VITE_API_BASE_URL (for example https://api.example.com/api) or
// put the built app and the API behind the same domain with an /api reverse proxy.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const apiTarget = env.VITE_DEV_API_TARGET || 'http://127.0.0.1:8000';
  return {
    plugins: [react()],
    server: { host: '127.0.0.1', port: 5173, proxy: { '/api': { target: apiTarget, changeOrigin: true } } },
    preview: { host: '127.0.0.1', port: 4173, proxy: { '/api': { target: apiTarget, changeOrigin: true } } },
  };
});
