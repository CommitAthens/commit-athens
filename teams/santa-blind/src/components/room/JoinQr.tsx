"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

/**
 * A QR code for the room's invite link. Scanning it opens the room's name prompt.
 * Generated in the browser (no network), from this site's own address.
 */
export function JoinQr({ code }: { code: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const url = `${window.location.origin}/room/${code}`;
    QRCode.toDataURL(url, { width: 480, margin: 1, errorCorrectionLevel: "M" })
      .then((dataUrl) => !cancelled && setSrc(dataUrl))
      .catch(() => !cancelled && setSrc(null));
    return () => {
      cancelled = true;
    };
  }, [code]);

  return (
    <div className="qr">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a generated data URL, nothing to optimize
        <img src={src} width={200} height={200} alt={`QR code to join room ${code}`} />
      ) : (
        <div className="qr-placeholder" aria-hidden />
      )}
    </div>
  );
}
