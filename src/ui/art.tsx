import Svg, { Circle, Path } from 'react-native-svg';

/** Nomad's one illustration: a line-drawn camel. scripts/icon.cjs draws the app icon from the same paths. */
export const CAMEL = [
  'M27 101 L28 76 C20 70 17 60 21 52 C24 46 30 45 34 42 C37 31 42 24 49 24 C56 24 60 32 64 40 C70 45 77 45 81 39 C84 34 84 27 86 21 C88 14 95 11 102 14 L111 18 C115 20 114 26 109 27 L101 28 C99 37 98 46 94 55 C91 63 87 69 81 73 L82 101 L74 101 L72 77 C61 80 50 80 39 78 L36 101 Z',
  'M46 80 L47 95 M64 79 L64 95', 'M20 54 C14 58 13 65 15 71', 'M89 15 L88 8 L95 12',
];
export function Camel({ size, tint = '#000000', weight = 3.2 }: { size: number; tint?: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="4 0 116 110" accessible={false}>
      {CAMEL.map((d) => <Path key={d} d={d} fill="none" stroke={tint} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />)}
      <Circle cx={100} cy={19.5} r={1.6} fill={tint} />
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
