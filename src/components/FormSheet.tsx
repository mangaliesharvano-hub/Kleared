import { ReactNode } from 'react';
import { Modal, ScrollView, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radius, type } from '../theme';
import ScreenHeader from './ScreenHeader';

interface Props {
  visible:     boolean;
  onClose:     () => void;
  title:       string;
  rightLabel?: string;
  onRight?:    () => void;
  children:    ReactNode;
}

export default function FormSheet({ visible, onClose, title, rightLabel, onRight, children }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={s.root}>
        <ScreenHeader title={title} onBack={onClose} rightLabel={rightLabel} onRight={onRight} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={s.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 24, paddingBottom: 60, gap: 4 },
});

export const fs = StyleSheet.create({
  label:      { ...type.label, color: colors.textSub, marginTop: 16, marginBottom: 8 },
  optional:   { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.textMuted },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    padding: 14, ...type.body, color: colors.text, backgroundColor: colors.inputBg,
  },
  notesInput: { minHeight: 80, textAlignVertical: 'top' },
  pillRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill:       { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg },
  pillOn:     { backgroundColor: colors.accent, borderColor: colors.accent },
  pillTxt:    { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.textSub },
  pillTxtOn:  { color: '#fff' },
  amountRow:  { flexDirection: 'row', gap: 10, alignItems: 'center' },
  amountWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14 },
  currSymbol: { fontFamily: fonts.semiBold, fontSize: 16, lineHeight: 22, color: colors.textSub, marginRight: 6 },
  amountInput:{ flex: 1, paddingVertical: 14, fontFamily: fonts.medium, fontSize: 22, color: colors.text },
  currToggle: { flexDirection: 'column', gap: 4 },
  primaryBtn: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 16 },
  primaryBtnTxt: { fontFamily: fonts.semiBold, fontSize: 16, lineHeight: 22, color: '#fff' },
});
