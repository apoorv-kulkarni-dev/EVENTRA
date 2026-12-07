import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const filterVirtualUrlsPlugin = () => ({
  name: 'filter-virtual-network-urls',
  configureServer(server) {
    const origPrintUrls = server.printUrls?.bind(server);
    server.printUrls = () => {
      if (server.resolvedUrls?.network) {
        server.resolvedUrls.network = server.resolvedUrls.network.filter(
          (u) => !/:\/\/(169\.254\.|192\.168\.56\.)/.test(u)
        );
      }
      if (origPrintUrls) origPrintUrls();
    };
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const port = Number(env.VITE_PORT) || 3000;
  const backendUrl = (env.VITE_BACKEND_URL || 'http://localhost:5001')
    .replace(/\/+$/, '')
    .replace('://localhost:', '://127.0.0.1:');

  const proxyConfig = {
    '/api': {
      target: backendUrl,
      changeOrigin: true,
    },
    '/socket.io': {
      target: backendUrl,
      ws: true,
      changeOrigin: true,
    },
  };

  return {
    plugins: [react(), filterVirtualUrlsPlugin()],
    server: {
      port,
      host: true,
      open: false,
      proxy: proxyConfig,
    },
    preview: {
      port: Number(env.VITE_PREVIEW_PORT) || 4173,
      host: true,
      proxy: proxyConfig,
    },
  };
});
