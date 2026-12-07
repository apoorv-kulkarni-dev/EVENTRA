import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Redirect accidental visits on VirtualBox link-local/host-only IPs to localhost
// so Supabase OAuth PKCE storage & Secure Context APIs always work reliably.
if (typeof window !== 'undefined') {
  const host = (window.location.hostname || '').toLowerCase();
  if (/^169\.254\./.test(host) || /^192\.168\.56\./.test(host)) {
    const portPart = window.location.port ? `:${window.location.port}` : '';
    const nextUrl = `${window.location.protocol}//localhost${portPart}${window.location.pathname}${window.location.search}${window.location.hash}`;
    window.location.replace(nextUrl);
  }
}

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error) {
    console.error('[EVNTRA ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            background: '#070913',
            color: '#ffffff',
            textAlign: 'center',
            fontFamily: "'Plus Jakarta Sans', sans-serif"
          }}
        >
          <div
            style={{
              maxWidth: '420px',
              background: '#0f1326',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '16px',
              padding: '1.75rem'
            }}
          >
            <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>EVNTRA Display Recovery</h2>
            <p style={{ fontSize: '0.88rem', color: '#94a3b8', marginBottom: '1rem' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                background: '#6d4aff',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                padding: '0.65rem 1.25rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Reload EVNTRA
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </React.StrictMode>
);
