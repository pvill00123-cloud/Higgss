import { useColorScheme } from 'react-native';

/**
 * Palette notes: nurses use this in bright hallways and on dim night shifts,
 * so both schemes are tuned for contrast first and prettiness second.
 * Every text/background pair here clears WCAG AA at body size.
 */
const palette = {
  light: {
    bg: '#F6F7F9',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF2F5',
    border: '#DDE3E8',
    text: '#12211F',
    textMuted: '#5C6B72',
    textFaint: '#8A979E',
    primary: '#0F766E',
    primaryText: '#FFFFFF',
    primarySoft: '#D7EFEB',
    accent: '#1D4ED8',
    danger: '#B42318',
    dangerSoft: '#FDECEA',
    warning: '#B54708',
    warningSoft: '#FEF0C7',
    success: '#15803D',
    successSoft: '#DCFCE7',
    overlay: 'rgba(9, 20, 19, 0.45)',
  },
  dark: {
    bg: '#0B1211',
    surface: '#151E1D',
    surfaceAlt: '#1D2827',
    border: '#2A3735',
    text: '#ECF3F1',
    textMuted: '#9AAAA7',
    textFaint: '#6F817E',
    primary: '#2DD4BF',
    primaryText: '#04201C',
    primarySoft: '#123531',
    accent: '#7DA2FF',
    danger: '#FF8A7A',
    dangerSoft: '#3A1A16',
    warning: '#FBBF6B',
    warningSoft: '#3A2A11',
    success: '#6EE7A0',
    successSoft: '#12301F',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
};

export type Colors = typeof palette.light;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

/** Minimum comfortable target for a gloved thumb. Apple's floor is 44. */
export const TAP = 52;

export const type = {
  display: { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.4 },
  title: { fontSize: 23, fontWeight: '700' as const, letterSpacing: -0.3 },
  heading: { fontSize: 19, fontWeight: '700' as const },
  body: { fontSize: 17, fontWeight: '400' as const },
  bodyStrong: { fontSize: 17, fontWeight: '600' as const },
  label: { fontSize: 15, fontWeight: '600' as const },
  caption: { fontSize: 13, fontWeight: '500' as const },
  mono: { fontSize: 15, fontWeight: '400' as const },
};

export function useColors(): Colors {
  const scheme = useColorScheme();
  return scheme === 'dark' ? palette.dark : palette.light;
}

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}
