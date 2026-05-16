import { TouchableOpacity, View, Text, StyleSheet, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radius } from '../theme';

interface Props {
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'secondary' | 'tertiary' | 'danger';
  icon?: string;
  activeOpacity?: number;
  style?: ViewStyle;
}

export default function PillButton({
  label,
  onPress,
  variant = 'secondary',
  icon,
  activeOpacity = 0.8,
  style,
}: Props) {
  // ── Tertiary: frosted glass + gradient border ─────────────────────────────
  if (variant === 'tertiary') {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={activeOpacity} style={style}>
        {/* Gradient border: TR→BL so TL+BR corners land at the bright midpoint */}
        <LinearGradient
          colors={['rgba(255,255,255,0.00)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.00)']}
          locations={[0, 0.45, 0.55, 1]}
          start={{ x: 1, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={s.tertiaryBorder}
        >
          <View style={s.tertiaryInner}>
            <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={s.tertiaryOverlay} pointerEvents="none" />
            <LinearGradient
              colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.00)']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFillObject}
              pointerEvents="none"
            />
            <Text style={s.tertiaryTxt}>{label}</Text>
            {icon != null && <Text style={s.tertiaryIcon}>{icon}</Text>}
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  // ── Solid, Secondary, Danger: plain pill ──────────────────────────────────
  const containerStyle =
    variant === 'solid'   ? s.solid :
    variant === 'danger'  ? s.danger : s.secondary;

  const textStyle =
    variant === 'solid'   ? s.solidTxt :
    variant === 'danger'  ? s.dangerTxt : s.secondaryTxt;

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={activeOpacity} style={[containerStyle, style]}>
      <Text style={textStyle}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  // ── Solid (primary) — accent fill, white text ───────────────────────────────
  solid: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  solidTxt: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#fff',
    letterSpacing: -0.1,
  },

  // ── Secondary — dark accent-tinted fill, accent text ────────────────────────
  secondary: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(224,112,31,0.18)',
  },
  secondaryTxt: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.accent,
    letterSpacing: -0.1,
  },

  // ── Danger — muted red fill, white text ─────────────────────────────────────
  danger: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(200,60,60,0.85)',
    alignItems: 'center',
  },
  dangerTxt: {
    fontFamily: fonts.medium,
    fontSize: 16,
    lineHeight: 22,
    color: '#fff',
    letterSpacing: -0.1,
  },

  // ── Tertiary — frosted glass, gradient border, icon support ─────────────────
  tertiaryBorder: { borderRadius: radius.pill, padding: 1 },
  tertiaryInner: {
    borderRadius: radius.pill,
    overflow: 'hidden',
    paddingHorizontal: 18,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tertiaryOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(14,15,12,0.42)',
  },
  tertiaryTxt: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#fff',
    letterSpacing: -0.1,
  },
  tertiaryIcon: {
    fontFamily: fonts.light,
    fontSize: 26,
    lineHeight: 26,
    color: colors.accent,
  },
});
