import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';

const QRCodeCanvas = ({ value, size = 84, alt = 'Scannable QR Code' }) => {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(String(value), {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#070913',
        light: '#ffffff'
      }
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return <QrCode size={Math.round(size * 0.6)} style={{ color: '#070913' }} />;
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      width={size}
      height={size}
      style={{ display: 'block', borderRadius: '4px' }}
    />
  );
};

export default QRCodeCanvas;
