import Svg, { Circle, Path } from 'react-native-svg';

/** Nomad's one illustration: a camel. scripts/icon.cjs draws the app icon from the same paths. */
export const BODY = 'M34 106 L31.5 80 C23.5 74 20 64 23.5 55 C26 48 32 45.5 36 40 C40 29 44 21 52 21 C60 21 63 31 67 39 C70.5 46 77.5 45 80.5 37 C83 30 83 25 86 19 C89 13 95 10.5 101 13 L111 17.5 C115.5 19.5 115 26 110 26.5 L100 27.5 C98 27.7 97 29 96.7 31 C95.5 42 93.5 51 89 59 C86.5 63.5 85.3 67 84.8 72 L82 106 L75 106 L72.5 80 C72 76 69.5 73.5 65.5 74 C58 75 52 75 47.5 74.5 C44.5 74.3 43 76 42.7 79 L41 106 Z';
export const EAR = 'M89 16 L88.5 8.5 L95 12.5';
export const TAIL = 'M23.5 56 C17.5 60 16.5 67 18 73';
/** Outlined on light screens; `solid` for small marks. */
export function Camel({ size, tint = '#000000', weight = 3.2, solid, sun }: { size: number; tint?: string; weight?: number; solid?: boolean; sun?: boolean }) {
  const line = { stroke: tint, strokeWidth: weight, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="8 0 114 110" accessible={false}>
      {sun ? <><Circle cx={52} cy={31} r={26} fill="#ffbd2e" /><Path d={BODY} fill="#ffffff" stroke="#ffffff" strokeWidth={weight + 8} strokeLinejoin="round" /></> : null}
      <Path d={EAR} fill={solid ? tint : 'none'} {...line} />
      <Path d={BODY} fill={solid ? tint : 'none'} {...line} />
      <Path d={TAIL} fill="none" {...line} />
      {solid ? null : <Circle cx={101} cy={19.5} r={1.8} fill={tint} />}
    </Svg>
  );
}

const ICONS = {
  drive: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12-10a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 17h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7',
  map: 'M9 5 3.500 7.500v12L9 17l6 2.500 5.500-2.500V5L15 7.500 9 5Zm0 0v12m6-9.500v12',
  ranks: 'M4 20v-6h5v6m0 0V5h6v15m0 0v-9h5v9M3 20h18',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7.500 8c.8-3.600 3.800-5.500 7.500-5.500s6.700 1.900 7.500 5.500',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4.500 4.500',
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6 6 18', next: 'M9 5l7 7-7 7',
} as const;
export function Icon({ name, size = 24, tint = '#000000' }: { name: keyof typeof ICONS; size?: number; tint?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}><Path d={ICONS[name]} fill="none" stroke={tint} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
