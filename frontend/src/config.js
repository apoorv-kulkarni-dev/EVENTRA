const configuredRawBackend = (import.meta.env.VITE_BACKEND_URL || '').trim().replace(/\/+$/, '');
const hasExplicitBackendUrl = Boolean(configuredRawBackend);

const resolveConfiguredBackendUrl = () => {
  if (!hasExplicitBackendUrl) {
    if (
      typeof window !== 'undefined' &&
      !import.meta.env.DEV &&
      window.location.protocol === 'https:'
    ) {
      return window.location.origin.replace(/\/+$/, '');
    }
  }

  const configured = configuredRawBackend || 'http://localhost:5001';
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
const browserOrigin = typeof window !== 'undefined' ? window.location.origin.replace(/\/+$/, '') : rawBackendUrl;
const useSameOriginApi =
  !import.meta.env.VITE_API_URL &&
  ((import.meta.env.DEV) || (!hasExplicitBackendUrl && typeof window !== 'undefined' && window.location.protocol === 'https:'));

export const BACKEND_URL = rawBackendUrl;
export const API_BASE = (
  import.meta.env.VITE_API_URL ||
  (useSameOriginApi ? '/api' : `${rawBackendUrl}/api`)
).replace(/\/+$/, '');

const isBrowserLocal =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const SOCKET_SERVER_URL = (
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.DEV && !isBrowserLocal ? browserOrigin : rawBackendUrl)
).replace(/\/+$/, '');
