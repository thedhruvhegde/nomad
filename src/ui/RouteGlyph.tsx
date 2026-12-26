import { useEffect, useMemo } from 'react';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { PathPoint } from '../core/route';
import { color } from './theme';

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);

/** The shape of a drive, drawn from its real geometry. The road draws itself, then the city pops in. */
export function RouteGlyph({ path, width, height, arrived }: { path: PathPoint[]; width: number; height: number; arrived: boolean }) {
  const { d, a, b, length } = useMemo(() => {
    const k = Math.cos((path[0][1] * Math.PI) / 180);
    const xs = path.map((p) => p[0] * k), ys = path.map((p) => -p[1]);
    const least = (v: number[]) => v.reduce((m, n) => Math.min(m, n), Infinity), most = (v: number[]) => v.reduce((m, n) => Math.max(m, n), -Infinity);
    const [x0, x1, y0, y1] = [least(xs), most(xs), least(ys), most(ys)];
    const pad = 14;
    const scale = Math.min((width - pad * 2) / (x1 - x0 || 1e-6), (height - pad * 2) / (y1 - y0 || 1e-6));
    const ox = (width - (x1 - x0) * scale) / 2, oy = (height - (y1 - y0) * scale) / 2;
    const pts = xs.map((x, i) => [ox + (x - x0) * scale, oy + (ys[i] - y0) * scale]);
    return {
      d: `M${pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}`, a: pts[0], b: pts[pts.length - 1],
      length: Math.ceil(pts.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0)) + 10,
    };
  }, [path, width, height]);
  const drawn = useSharedValue(0), pop = useSharedValue(0);
  useEffect(() => {
    drawn.value = withDelay(250, withTiming(1, { duration: 900, easing: Easing.inOut(Easing.cubic) }));
    pop.value = withDelay(1050, withSpring(1, { damping: 9, stiffness: 180 }));
  }, []);
  const road = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value) }));
  const city = useAnimatedProps(() => ({ r: Math.max(0, 9 * pop.value) }));
  return (
    <Svg width={width} height={height}>
      <APath d={d} animatedProps={road} strokeDasharray={[length, length]} stroke={color.gold} strokeWidth={5} strokeLinecap="round" fill="none" strokeLinejoin="round" />
      <Circle cx={a[0]} cy={a[1]} r={5} fill={color.canvas} stroke={color.ink} strokeWidth={2} />
      <ACircle cx={b[0]} cy={b[1]} animatedProps={city} fill={arrived ? color.gold : color.canvas} stroke={color.ink} strokeWidth={2} />
    </Svg>
  );
}
