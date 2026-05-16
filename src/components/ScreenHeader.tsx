import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, type } from '../theme';

interface Props {
  title:          string;
  onBack:         () => void;
  rightLabel?:    string;
  onRight?:       () => void;
  rightDisabled?: boolean;
}

export default function ScreenHeader({ title, onBack, rightLabel, onRight, rightDisabled }: Props) {
  return (
    <View style={styles.bar}>

      {/* Circular glassmorphic back button */}
      <TouchableOpacity onPress={onBack} activeOpacity={0.7}>
        {/* Gradient border: TR→BL so TL+BR corners are bright, TR+BL transparent */}
        <LinearGradient
          colors={['rgba(255,255,255,0.00)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.00)']}
          locations={[0, 0.45, 0.55, 1]}
          start={{ x: 1, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.backBorder}
        >
          <View style={styles.backInner}>
            <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={styles.backOverlay} pointerEvents="none" />
            <LinearGradient
              colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.00)']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFillObject}
              pointerEvents="none"
            />
            <Text style={styles.backArrow}>←</Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>

      <Text style={styles.title} numberOfLines={1}>{title}</Text>

      {/* Right action — invisible spacer when absent so title stays centred */}
      <View style={styles.rightSlot}>
        {rightLabel && onRight ? (
          <TouchableOpacity onPress={onRight} disabled={rightDisabled} activeOpacity={0.7}>
            <Text style={[styles.rightTxt, rightDisabled && styles.rightDisabled]}>
              {rightLabel}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

    </View>
  );
}

const BTN = 40;

const styles = StyleSheet.create({
  bar: {
    flexDirection:     'row',
    alignItems:        'center',
    paddingHorizontal: 16,
    paddingVertical:   12,
    gap: 8,
  },

  // ── Glassmorphic circle ─────────────────────────────────────────────────────
  backBorder: {
    width:        BTN + 2,
    height:       BTN + 2,
    borderRadius: (BTN + 2) / 2,
    padding:      1,
  },
  backInner: {
    width:           BTN,
    height:          BTN,
    borderRadius:    BTN / 2,
    overflow:        'hidden',
    alignItems:      'center',
    justifyContent:  'center',
  },
  backOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(14,15,12,0.42)',
  },
  backArrow: {
    fontFamily: fonts.medium,
    fontSize:   17,
    color:      '#fff',
    lineHeight: 22,
  },

  title: {
    flex:      1,
    textAlign: 'center',
    ...type.heading,
    color:     colors.text,
  },

  rightSlot: {
    width:      BTN + 2,   // matches back button width so title stays centred
    alignItems: 'flex-end',
  },
  rightTxt: {
    fontFamily: fonts.semiBold,
    fontSize:   16,
    lineHeight: 22,
    color:      colors.accent,
  },
  rightDisabled: { opacity: 0.35 },
});
