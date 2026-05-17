import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { addDays } from '../utils/period';
import { colors, fonts, radius } from '../theme';

interface Props {
  date:      Date;
  onChange:  (d: Date) => void;
  maxDate?:  Date;
  format?:   (d: Date) => string;
}

function defaultFormat(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export default function DateStepPicker({ date, onChange, maxDate, format = defaultFormat }: Props) {
  const atMax = maxDate != null && date >= maxDate;
  return (
    <View style={styles.row}>
      <TouchableOpacity style={styles.arrow} onPress={() => onChange(addDays(date, -1))}>
        <Text style={styles.arrowTxt}>‹</Text>
      </TouchableOpacity>
      <View style={styles.display}>
        <Text style={styles.txt}>{format(date)}</Text>
      </View>
      <TouchableOpacity style={styles.arrow} onPress={() => onChange(addDays(date, 1))} disabled={atMax}>
        <Text style={[styles.arrowTxt, atMax && { opacity: 0.25 }]}>›</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
  arrow:   { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  arrowTxt:{ fontSize: 22, color: colors.text, lineHeight: 28 },
  display: { flex: 1, backgroundColor: colors.inputBg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center' },
  txt:     { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.text },
});
