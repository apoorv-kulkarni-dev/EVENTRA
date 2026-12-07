const resolveConfiguredBackendUrl = () => {
  const configured = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:5001').replace(/\/+$/, '');
  if (typeof window === 'undefined') return configured;

  const currentHost = window.location.hostname;
  const isBrowserLocal = currentHost === 'localhost' || currentHost === '127.0.0.1';
  const isHttpLan = window.location.protocol === 'http:' && !isBrowserLocal;
  if (isHttpLan) {
    try {
      const parsed = new URL(configured);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        parsed.hostname = currentHost;
        return parsed.toString().replace(/\/+$/, '');
      }
    } catch {
      return configured;
    }
  }
  return configured;
};

const rawBackendUrl = resolveConfiguredBackendUrl();
const useDevProxy = import.meta.env.DEV && !import.meta.env.VITE_API_URL;
const browserOrigin = typeof window !== 'undefined' ? window.location.origin : rawBackendUrl;

export const BACKEND_URL = rawBackendUrl;
export const API_BASE = (
  import.meta.env.VITE_API_URL ||
  (useDevProxy ? '/api' : `${rawBackendUrl}/api`)
).replace(/\/+$/, '');

export const SOCKET_SERVER_URL = (
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.DEV ? browserOrigin : rawBackendUrl)
).replace(/\/+$/, '');
