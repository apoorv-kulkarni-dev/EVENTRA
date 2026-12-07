import React, { useState, useEffect } from 'react';
import { X, Smartphone, Copy, Check, Wifi, AlertTriangle, RefreshCw } from 'lucide-react';
import { API_BASE } from '../config';
import {
  isLocalHostname,
  fetchLanNetworkInfo,
  buildShareOrigin,
  copyTextSafely
} from '../utils/network';
import QRCodeCanvas from './QRCodeCanvas';

const PhoneScannerModal = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [loadingLan, setLoadingLan] = useState(false);
  const [networkInterfaces, setNetworkInterfaces] = useState([]);
  const [selectedIp, setSelectedIp] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [backendReachable, setBackendReachable] = useState(true);

  const browserIsLocal =
    typeof window !== 'undefined' ? isLocalHostname(window.location.hostname) : true;

  const loadLanAddresses = async (force = false) => {
    setLoadingLan(true);
    const info = await fetchLanNetworkInfo(API_BASE, { force });
    setBackendReachable(info.backendReachable);
    setNetworkInterfaces(info.networkInterfaces || []);
    if (info.primaryIp) {
      setSelectedIp((prev) => prev || info.primaryIp);
      setCustomUrl(buildShareOrigin(info.primaryIp));
    } else if (typeof window !== 'undefined') {
      setCustomUrl(window.location.origin);
    }
    setLoadingLan(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    if (!browserIsLocal && typeof window !== 'undefined') {
      setCustomUrl(window.location.origin);
    } else {
      loadLanAddresses(true);
    }
  }, [isOpen, browserIsLocal]);

  if (!isOpen) return null;

  const targetUrl =
    (customUrl || '').trim() ||
    buildShareOrigin(selectedIp);

  const isTargetLocalhost =
    targetUrl.includes('://localhost') ||
    targetUrl.includes('://127.0.0.1') ||
    targetUrl.includes('://169.254.') ||
    targetUrl.includes('://192.168.56.');

  const handleSelectAdapter = (ip) => {
    setSelectedIp(ip);
    setCustomUrl(buildShareOrigin(ip));
  };

  const handleCopy = async () => {
    const ok = await copyTextSafely(targetUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-dialog modal-md" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px', textAlign: 'center' }}>
        <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
          <X size={20} />
        </button>

        <div className="owner-shield-badge" style={{ marginBottom: '0.85rem' }}>
          <Smartphone size={26} style={{ color: 'var(--accent-cyan)' }} />
        </div>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '0.35rem' }}>
          Open EVNTRA on Smartphone
        </h2>
        <p style={{ fontSize: '0.84rem', color: 'var(--ink-soft)', marginBottom: '1rem' }}>
          Scan this QR code with your phone&apos;s camera while connected to the same Wi-Fi network as this computer.
        </p>

        {networkInterfaces.length > 0 && browserIsLocal && (
          <div style={{ marginBottom: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontSize: '0.75rem', color: 'var(--accent-emerald)', marginBottom: '0.45rem' }}>
              <Wifi size={13} />
              <span>Detected PC Network URLs</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.4rem' }}>
              {networkInterfaces.slice(0, 4).map((iface) => {
                const active = selectedIp === iface.address;
                return (
                  <button
                    key={`${iface.name}-${iface.address}`}
                    type="button"
                    onClick={() => handleSelectAdapter(iface.address)}
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                    style={{ fontSize: '0.72rem', padding: '0.28rem 0.6rem' }}
                    title={iface.isVirtual ? `${iface.name} (Virtual adapter — try Wi-Fi first)` : iface.name}
                  >
                    {iface.name.replace(/\*.*$/, '').trim()}: {iface.address}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div style={{
          display: 'inline-flex',
          padding: '1rem',
          background: '#ffffff',
          borderRadius: '14px',
          marginBottom: '1rem',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)'
        }}>
          <QRCodeCanvas value={targetUrl} size={184} alt="Open EVNTRA on mobile" />
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          background: 'rgba(7, 9, 19, 0.7)',
          border: '1px solid var(--hairline)',
          borderRadius: 'var(--radius-sm)',
          padding: '0.4rem 0.6rem',
          marginBottom: '0.85rem'
        }}>
          <input
            type="text"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            aria-label="Mobile QR URL"
            className="mono-text"
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--accent-cyan)',
              fontSize: '0.78rem',
              flex: 1,
              minWidth: 0
            }}
          />
          <button
            type="button"
            onClick={() => loadLanAddresses(true)}
            className="btn btn-icon"
            title="Refresh LAN IP"
            disabled={loadingLan}
            style={{ width: '30px', height: '30px' }}
          >
            <RefreshCw size={13} className={loadingLan ? 'pulse-signal' : ''} />
          </button>
          <button type="button" onClick={handleCopy} className="btn btn-outline btn-sm" style={{ padding: '0.3rem 0.6rem' }}>
            {copied ? <Check size={14} style={{ color: 'var(--accent-emerald)' }} /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {isTargetLocalhost ? (
          <div className="alert-box alert-error" style={{ textAlign: 'left', fontSize: '0.76rem', marginBottom: '0.75rem' }}>
            <AlertTriangle size={15} style={{ flexShrink: 0 }} />
            <span>
              <strong>Phones cannot open &ldquo;localhost&rdquo;.</strong>{' '}
              {!backendReachable
                ? 'Start the backend server (npm run dev) so your PC Wi-Fi IP can be auto-detected, or type http://192.168.x.x:3000 above.'
                : 'No active Wi-Fi/LAN IP was found. Connect your PC & phone to the same Wi-Fi/Hotspot, then click Refresh.'}
            </span>
          </div>
        ) : (
          <div style={{
            textAlign: 'left',
            fontSize: '0.74rem',
            color: 'var(--ink-soft)',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid var(--hairline)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.65rem 0.8rem',
            lineHeight: 1.45
          }}>
            <strong style={{ color: '#fff' }}>If the phone still won&apos;t load after scanning:</strong>
            <ul style={{ margin: '0.3rem 0 0 1.1rem', padding: 0 }}>
              <li>Ensure your smartphone is on the <strong>same Wi-Fi</strong> (try your Windows Mobile Hotspot if college Wi-Fi blocks peer devices).</li>
              <li>On Windows, set your Wi-Fi profile to <strong>Private</strong> or allow <strong>Node.js / Port 3000</strong> through Windows Defender Firewall.</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default PhoneScannerModal;
