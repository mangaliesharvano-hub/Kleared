import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { colors, fonts } from '../theme';

interface Props {
  label:   string;
  onPress: () => void;
}

export default function DeleteLink({ label, onPress }: Props) {
  return (
    <TouchableOpacity style={styles.wrap} onPress={onPress}>
      <Text style={styles.txt}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 16, marginTop: 4 },
  txt:  { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.expense },
});
