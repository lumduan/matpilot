import { QR_QUIET, qrPath, type QrCode } from '@/lib/share/qr';

/** A QR code: dark on white in both themes, as readers expect, with the light border they need. */
export function QrPicture({
  code,
  label,
  testId,
}: {
  readonly code: QrCode;
  readonly label: string;
  readonly testId: string;
}) {
  const size = code.size + 2 * QR_QUIET;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      data-version={code.version}
      data-level={code.level}
      data-testid={testId}
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={qrPath(code)} fill="#000000" />
    </svg>
  );
}
