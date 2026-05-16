// Wise Design System — https://wise.design/foundations/

// Inter font family (loaded in App.tsx)
export const fonts = {
  light:    'Inter_300Light',
  regular:  'Inter_400Regular',
  medium:   'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold:     'Inter_700Bold',
} as const;

// 4-pt spacing scale (Wise)
export const spacing = {
  s4:        4,
  s8:        8,
  s12:       12,
  s16:       16,
  s24:       24,
  s32:       32,
  s40:       40,
  s48:       48,
  screen:    24,
  component: 16,
  section:   32,
  textGap:   8,
} as const;

export const colors = {
  // ── Dark base (Wise dark background) ────────────
  bg: '#0E0F0C',

  // Blob accent colours (visible but subtle on dark)
  blob1: '#C85E20',
  blob2: '#8B3A0E',

  // ── Surfaces ─────────────────────────────────────
  glass:       'rgba(255,255,255,0.07)',
  glassBorder: 'rgba(255,255,255,0.10)',
  glassDark:   'rgba(0,0,0,0.35)',

  // ── Brand accent (warm coral, brighter for dark bg) ──
  accent: '#E0701F',

  // ── Content colours (dark mode) ──────────────────
  text:      '#FFFFFF',
  textSub:   'rgba(255,255,255,0.65)',
  textMuted: 'rgba(255,255,255,0.38)',

  // ── Semantic ──────────────────────────────────────
  income:  '#9FE870',    // Wise bright green
  expense: '#FF6060',
  warning: '#EDC843',

  // ── Structural ────────────────────────────────────
  border:  'rgba(255,255,255,0.10)',
  divider: 'rgba(255,255,255,0.08)',
  inputBg: 'rgba(255,255,255,0.09)',

  // ── Tab bar ───────────────────────────────────────
  tabBg:     'rgba(14,15,12,0.97)',
  tabBorder: 'rgba(255,255,255,0.08)',
};

// Wise mobile border radius scale
export const radius = {
  sm:   10,
  md:   16,
  lg:   24,
  xl:   32,
  pill: 100,
} as const;

// Typography — Inter with Wise-aligned mobile scale
export const type = {
  hero:    { fontFamily: fonts.semiBold, fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  title:   { fontFamily: fonts.semiBold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.semiBold, fontSize: 17, lineHeight: 24, letterSpacing: -0.1 },
  value:   { fontFamily: fonts.medium,   fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  body:    { fontFamily: fonts.regular,  fontSize: 16, lineHeight: 22 },
  label:   { fontFamily: fonts.medium,   fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  sub:     { fontFamily: fonts.regular,  fontSize: 14, lineHeight: 20 },
} as const;

export const shadow = {
  glass: {
    shadowColor:   '#000000',
    shadowOffset:  { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius:  12,
    elevation:     3,
  },
  card: {
    shadowColor:   '#000000',
    shadowOffset:  { width: 0, height: 6 },
    shadowOpacity: 0.40,
    shadowRadius:  20,
    elevation:     8,
  },
  tab: {
    shadowColor:   '#000000',
    shadowOffset:  { width: 0, height: -1 },
    shadowOpacity: 0.30,
    shadowRadius:  20,
    elevation:     12,
  },
} as const;
