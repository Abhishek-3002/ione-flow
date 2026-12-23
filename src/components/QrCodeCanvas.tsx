import {useEffect, useRef, useState} from 'react';
import QRCode from 'qrcode';

interface QrCodeCanvasProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrCodeCanvas({value, size = 180, label = 'QR Code'}: QrCodeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas || !value) return;
    QRCode.toCanvas(
      canvas,
      value,
      {
        width: size,
        margin: 2,
        color: {dark: '#0b1f3a', light: '#ffffff'},
      },
      (err) => {
        if (!active) return;
        setFailed(Boolean(err));
      }
    );
    return () => {
      active = false;
    };
  }, [value, size]);

  if (failed) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-brand-400 bg-brand-50 text-xs text-brand-700 dark:border-brand-700 dark:bg-brand-900/30 dark:text-brand-200"
        style={{width: size, height: size}}
      >
        Unable to render QR
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-label={label}
      className="rounded-xl border border-[#dce3ec] bg-white p-1 dark:border-[#223859]"
    />
  );
}
