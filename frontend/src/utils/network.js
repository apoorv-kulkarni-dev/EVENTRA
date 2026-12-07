let cachedLanInfo = null;
let inflightLanPromise = null;

export const isLocalHostname = (hostname = '') => {
  const clean = String(hostname).toLowerCase();
  return (
    clean === 'localhost' ||
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === '[::1]' ||
    /^169\.254\./.test(clean) ||
    /^192\.168\.56\./.test(clean)
  );
};

export const getSafeAuthOrigin = () => {
  if (typeof window === 'undefined') return 'http://localhost:3000';
  const { protocol, hostname, port, origin } = window.location;
  if (isLocalHostname(hostname)) {
    return `${protocol}//localhost${port ? `:${port}` : ''}`;
  }
  return origin;
};

export const fetchLanNetworkInfo = async (apiBase, { force = false } = {}) => {
  if (!force && cachedLanInfo) return cachedLanInfo;
  if (!force && inflightLanPromise) return inflightLanPromise;

  inflightLanPromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${apiBase}/health`, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error('Health check failed');
      const data = await res.json();
      const interfaces = Array.isArray(data.networkInterfaces) ? data.networkInterfaces : [];
      const ips = Array.isArray(data.networkIps)
        ? data.networkIps
        : interfaces.map((n) => n.address).filter(Boolean);
      const preferredInterface = interfaces.find((n) => !n.isVirtual) || interfaces[0] || null;
      cachedLanInfo = {
        networkIps: ips,
        networkInterfaces: interfaces,
        primaryIp: preferredInterface?.address || ips[0] || null,
        backendReachable: true
      };
      return cachedLanInfo;
    } catch {
      return {
        networkIps: [],
        networkInterfaces: [],
        primaryIp: null,
        backendReachable: false
      };
    } finally {
      inflightLanPromise = null;
    }
  })();

  return inflightLanPromise;
};

export const buildShareOrigin = (preferredIp = '') => {
  if (typeof window === 'undefined') {
    return preferredIp ? `http://${preferredIp}:3000` : 'http://localhost:3000';
  }
  const { protocol, hostname, port, origin } = window.location;
  if (isLocalHostname(hostname) && preferredIp) {
    return `${protocol}//${preferredIp}${port ? `:${port}` : ''}`;
  }
  return origin;
};

export const buildPassVerifyUrl = (passCode, originOverride = '') => {
  const cleanCode = String(passCode || '').trim();
  if (!cleanCode) return '';
  const origin = originOverride || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  return `${origin.replace(/\/+$/, '')}/verify?code=${encodeURIComponent(cleanCode)}`;
};

export const copyTextSafely = async (text) => {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for HTTP LAN origins on mobile/desktop
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};
