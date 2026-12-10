/**
 * Stand-in for a real QR code: a QR-looking grid drawn from the token text, so
 * each token looks different in stories. It does not scan. Replace with a real
 * encoder (e.g. the `qrcode` package) when the station is wired to the API.
 */
export function QrPattern({ token, className, label = "QR สำหรับลงเวลา" }: { token: string; className?: string; label?: string }) {
  const n = 29;
  let seed = 0;
  for (const ch of token) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) % 1000) / 1000;
  };

  const inFinder = (x: number, y: number) =>
    [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ].some(([fx, fy]) => x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7);

  const cells: string[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!inFinder(x, y) && rand() > 0.52) cells.push(`M${x} ${y}h1v1h-1z`);
    }
  }
  const finder = (fx: number, fy: number) => `M${fx} ${fy}h7v7h-7zM${fx + 1} ${fy + 1}v5h5v-5zM${fx + 2} ${fy + 2}h3v3h-3z`;

  return (
    <svg role="img" aria-label={label} viewBox={`-2 -2 ${n + 4} ${n + 4}`} className={className} shapeRendering="crispEdges">
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" />
      <path d={cells.join("")} fill="#1f1f24" />
      <path d={finder(0, 0) + finder(n - 7, 0) + finder(0, n - 7)} fill="#1f1f24" fillRule="evenodd" />
    </svg>
  );
}
