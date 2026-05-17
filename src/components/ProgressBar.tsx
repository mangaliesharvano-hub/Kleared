import { View, StyleSheet } from 'react-native';
import { colors } from '../theme';

interface Props { progress: number }

export default function ProgressBar({ progress }: Props) {
  const p = Math.min(Math.max(progress, 0), 1);
  const fill = p < 0.7 ? colors.income : p < 0.9 ? colors.warning : colors.expense;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${p * 100}%`, backgroundColor: fill }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 3, backgroundColor: 'rgba(255,255,255,0.10)', borderRadius: 4, overflow: 'hidden', marginTop: 12 },
  fill:  { height: '100%', borderRadius: 4 },
});
