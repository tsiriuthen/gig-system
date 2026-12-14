import { create } from "qrcode";

/**
 * The station QR, drawn as SVG from the token (the `qrcode` package). A 4-module quiet zone
 * keeps it readable from a phone held at an angle. An empty token draws nothing.
 */
export function QrCode({ token, className, label = "QR สำหรับลงเวลา" }: { token: string; className?: string; label?: string }) {
  if (!token) return <div role="img" aria-label={label} className={`${className ?? ""} bg-white`} />;
  // Medium error correction: still reads with glare on a screen, and stays a small grid.
  const { modules } = create(token, { errorCorrectionLevel: "M" });
  const n = modules.size;
  const cells: string[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (modules.get(y, x)) cells.push(`M${x} ${y}h1v1h-1z`);
    }
  }
  return (
    <svg role="img" aria-label={label} viewBox={`-4 -4 ${n + 8} ${n + 8}`} className={className} shapeRendering="crispEdges">
      <rect x={-4} y={-4} width={n + 8} height={n + 8} fill="#fff" />
      <path d={cells.join("")} fill="#1f1f24" />
    </svg>
  );
}
