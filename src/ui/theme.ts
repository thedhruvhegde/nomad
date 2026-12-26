import { Platform, type TextStyle } from 'react-native';

/** Tokens from DESIGN.md. Black on paper white; pills for anything you touch, 12px for cards. */
export const color = {
  canvas: '#ffffff', soft: '#fafafa', dark: '#171717', hairline: '#e5e5e5', hairlineStrong: '#d4d4d4',
  ink: '#000000', inkDeep: '#090909', charcoal: '#525252', body: '#737373', mute: '#a3a3a3',
  onDark: '#ffffff', onDarkMute: 'rgba(255,255,255,0.7)',
  red: '#ff5f56', yellow: '#ffbd2e', green: '#27c93f',
  /** The terminal yellow, borrowed for the map. It means one thing: you drove there. */
  gold: '#ffbd2e',
} as const;
export const radius = { sm: 6, md: 8, lg: 12, full: 9999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, section: 40 } as const;
export const MAX_WIDTH = 720;

// iOS resolves ui-rounded to SF Pro Rounded and ui-monospace to SF Mono. Elsewhere headings use Nunito.
const ios = Platform.OS === 'ios';
const web = Platform.OS === 'web';
export const face = {
  display: (weight: 500 | 600): TextStyle => (ios ? { fontFamily: 'ui-rounded', fontWeight: `${weight}` } : { fontFamily: weight === 600 ? 'Nunito_700Bold' : 'Nunito_600SemiBold' }),
  sans: (weight: 400 | 500): TextStyle => ({ fontFamily: web ? 'ui-sans-serif, system-ui, -apple-system, Inter, sans-serif' : undefined, fontWeight: `${weight}` }),
  mono: { fontFamily: ios ? 'ui-monospace' : web ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' : 'monospace' } as TextStyle,
};
export const type = {
  clock: { ...face.display(500), fontSize: 64, lineHeight: 72, fontVariant: ['tabular-nums'] },
  hero: { ...face.display(500), fontSize: 36, lineHeight: 40 },
  title: { ...face.display(500), fontSize: 30, lineHeight: 36 },
  heading: { ...face.display(600), fontSize: 24, lineHeight: 32 },
  subheading: { ...face.display(500), fontSize: 20, lineHeight: 28 },
  label: { ...face.display(500), fontSize: 18, lineHeight: 28 },
  body: { ...face.sans(400), fontSize: 16, lineHeight: 24 },
  strong: { ...face.sans(500), fontSize: 16, lineHeight: 24 },
  small: { ...face.sans(400), fontSize: 14, lineHeight: 20 },
  smallStrong: { ...face.sans(500), fontSize: 14, lineHeight: 20 },
  caption: { ...face.sans(400), fontSize: 12, lineHeight: 16 },
  code: { ...face.mono, fontSize: 14, lineHeight: 20 },
} satisfies Record<string, TextStyle>;
export type TypeName = keyof typeof type;
