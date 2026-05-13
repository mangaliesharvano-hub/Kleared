// Warm peach/coral base — matches the Cleo screenshot aesthetic
export const colors = {
  // Base background — very light so blob contrasts clearly
  bg: '#FAF3EC',           // near-white warm cream

  // Blob colors — prominent warm coral/salmon
  blob1: '#E8906A',        // warm coral outer  (opacity 0.82)
  blob2: '#D96840',        // deep orange inner (opacity 0.60)

  // Glassmorphism cards
  glass: 'rgba(255,255,255,0.55)',
  glassBorder: 'rgba(255,255,255,0.72)',
  glassDark: 'rgba(255,255,255,0.30)',  // darker glass for contrast sections

  // Accent
  accent: '#C0581A',       // warm burnt orange

  // Semantic
  income: '#2E7D52',
  expense: '#C0392B',
  warning: '#B8762A',

  // Text — dark on warm background
  text: '#2C1206',
  textSub: '#8C6A55',
  textMuted: '#B89A82',

  // Tab bar
  tabBg: 'rgba(255,255,255,0.70)',
  tabBorder: 'rgba(255,255,255,0.85)',

  // Structural
  border: 'rgba(255,255,255,0.65)',
  divider: 'rgba(44,18,6,0.06)',
  inputBg: 'rgba(255,255,255,0.80)',
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 100,
};

export const type = {
  hero:    { fontSize: 36, fontWeight: '400' as const, letterSpacing: -0.5 },
  title:   { fontSize: 22, fontWeight: '400' as const, letterSpacing: -0.2 },
  heading: { fontSize: 16, fontWeight: '500' as const, letterSpacing: -0.1 },
  value:   { fontSize: 20, fontWeight: '500' as const, letterSpacing: -0.3 },
  body:    { fontSize: 14, fontWeight: '400' as const },
  label:   { fontSize: 11, fontWeight: '500' as const, letterSpacing: 0.5, textTransform: 'uppercase' as const },
  sub:     { fontSize: 13, fontWeight: '400' as const },
};

export const shadow = {
  glass: {
    shadowColor: '#A05030',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  tab: {
    shadowColor: '#8B4020',
    shadowOffset: { width: 0, height: -1 },
    shadowOpacity: 0.10,
    shadowRadius: 20,
    elevation: 10,
  },
};
