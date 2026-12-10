import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function Qr({ text, size = 240, label }: { text: string; size?: number; label: string }) {
  const [src, set] = useState('');
  useEffect(() => { QRCode.toDataURL(text, { width: size * 2, margin: 1 }).then(set); }, [text, size]);
  return src ? <img src={src} width={size} height={size} alt={label} className="mx-auto" /> : null;
}
