// The logo mark (three right-aligned bars on an indigo tile) as plain flex boxes, so next/og can render it.
export function BrandMark({ size, radius = size * 0.22 }: { size: number; radius?: number }) {
  const u = size / 32; // drawn on the same 32-unit grid as app/icon.svg
  const bar = (left: number, color: string) => (
    <div style={{ display: 'flex', marginLeft: left * u, width: (26 - left) * u, height: 4.5 * u, borderRadius: 2.25 * u, background: color }} />
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2.25 * u, width: size, height: size, borderRadius: radius, background: '#4F46E5' }}>
      {bar(6, '#FFFFFF')}
      {bar(10.4, '#C7D2FE')}
      {bar(14.9, '#5EEAD4')}
    </div>
  );
}
