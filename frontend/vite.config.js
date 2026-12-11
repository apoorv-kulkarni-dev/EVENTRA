import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const devNetworkAndProxyPlugin = () => ({
  name: 'dev-network-and-ws-proxy-guard',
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

    // Suppress noisy Windows client-disconnect WS proxy reset logs (ECONNRESET/ECONNABORTED/EPIPE)
    // while keeping genuine backend connection errors (such as ECONNREFUSED) visible.
    const logger = server.config?.logger;
    if (logger && typeof logger.error === 'function') {
      const origError = logger.error.bind(logger);
      logger.error = (msg, options) => {
        const code = options?.error?.code;
        if (
          typeof msg === 'string' &&
          msg.includes('ws proxy socket error') &&
          (code === 'ECONNRESET' || code === 'ECONNABORTED' || code === 'EPIPE')
        ) {
          return;
        }
        origError(msg, options);
      };
    }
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
      rewriteWsOrigin: true,
    },
  };

  return {
    plugins: [react(), devNetworkAndProxyPlugin()],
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
