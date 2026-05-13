import { Text, StyleSheet } from 'react-native';
import GlassCard from './GlassCard';
import { colors, type } from '../theme';

interface Props { label: string; eur: string; mxn: string }

export default function SummaryCard({ label, eur, mxn }: Props) {
  return (
    <GlassCard>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.eur}>{eur}</Text>
      <Text style={styles.mxn}>{mxn}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  label: { ...type.label, color: colors.textSub, marginBottom: 8 },
  eur:   { ...type.value, color: colors.text },
  mxn:   { ...type.sub,   color: colors.textMuted, marginTop: 3 },
});
