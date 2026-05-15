import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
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

      {/* Wise-style rounded back button */}
      <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
        <Text style={styles.backArrow}>←</Text>
      </TouchableOpacity>

      <Text style={styles.title} numberOfLines={1}>{title}</Text>

      {/* Right action (e.g. Save) — invisible spacer when absent so title stays centred */}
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

const styles = StyleSheet.create({
  bar: {
    flexDirection:  'row',
    alignItems:     'center',
    paddingHorizontal: 16,
    paddingVertical:   12,
    gap: 8,
  },

  // Rounded pill button — matches the Wise reference
  backBtn: {
    width:           40,
    height:          40,
    borderRadius:    12,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    alignItems:      'center',
    justifyContent:  'center',
    borderWidth:     1,
    borderColor:     'rgba(44, 18, 6, 0.10)',
    shadowColor:     '#000',
    shadowOffset:    { width: 0, height: 1 },
    shadowOpacity:   0.07,
    shadowRadius:    4,
    elevation:       2,
  },
  backArrow: {
    fontFamily: fonts.medium,
    fontSize:   17,
    color:      colors.text,
    lineHeight: 22,
  },

  title: {
    flex:       1,
    textAlign:  'center',
    ...type.heading,
    color:      colors.text,
  },

  rightSlot: {
    width:       70,
    alignItems:  'flex-end',
  },
  rightTxt: {
    fontFamily: fonts.semiBold,
    fontSize:   16,
    lineHeight: 22,
    color:      colors.accent,
  },
  rightDisabled: { opacity: 0.35 },
});
