import Svg, { Circle, Path } from 'react-native-svg';
import type { PathPoint } from '../core/route';
import { color } from './theme';

/** The shape of a drive, drawn from its real geometry. Used on tickets and share cards. */
export function RouteGlyph({ path, width, height, arrived }: { path: PathPoint[]; width: number; height: number; arrived: boolean }) {
  const k = Math.cos((path[0][1] * Math.PI) / 180);
  const xs = path.map((p) => p[0] * k), ys = path.map((p) => -p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = 14;
  const scale = Math.min((width - pad * 2) / (x1 - x0 || 1e-6), (height - pad * 2) / (y1 - y0 || 1e-6));
  const ox = (width - (x1 - x0) * scale) / 2, oy = (height - (y1 - y0) * scale) / 2;
  const pts = xs.map((x, i) => [ox + (x - x0) * scale, oy + (ys[i] - y0) * scale]);
  const [a, b] = [pts[0], pts[pts.length - 1]];
  return (
    <Svg width={width} height={height}>
      <Path d={`M${pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}`} stroke={color.gold} strokeWidth={5} strokeLinecap="round" fill="none" strokeLinejoin="round" />
      <Circle cx={a[0]} cy={a[1]} r={5} fill={color.canvas} stroke={color.ink} strokeWidth={2} />
      <Circle cx={b[0]} cy={b[1]} r={9} fill={arrived ? color.gold : color.canvas} stroke={color.ink} strokeWidth={2} />
    </Svg>
  );
}
