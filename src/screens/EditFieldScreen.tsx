import { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadData, saveData } from '../store/storage';
import { colors, fonts, radius, type } from '../theme';
import ScreenHeader from '../components/ScreenHeader';

type Params = { fieldKey: string; label: string; keyboardType?: 'default' | 'decimal-pad' } | null;

export default function EditFieldScreen({ params, onClose }: { params: Params; onClose: () => void }) {
  const [value, setValue] = useState('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!params) return;
    loadData().then((d) => {
      setValue(params.fieldKey === 'exchangeRate'
        ? d.settings.exchangeRate.toString()
        : (d.settings as any)[params.fieldKey] ?? '');
      setTimeout(() => inputRef.current?.focus(), 80);
    });
  }, [params?.fieldKey]);

  async function handleSave() {
    if (!params) return;
    const trimmed = value.trim();
    const data = await loadData();

    if (params.fieldKey === 'exchangeRate') {
      const rate = parseFloat(trimmed.replace(',', '.'));
      if (isNaN(rate) || rate <= 0) { Alert.alert('Invalid rate', 'Enter a valid positive number.'); return; }
      await saveData({ ...data, settings: { ...data.settings, exchangeRate: rate } });
    } else {
      if (!trimmed) { Alert.alert('Required', 'This field cannot be empty.'); return; }
      await saveData({ ...data, settings: { ...data.settings, [params.fieldKey]: trimmed } });
    }
    onClose();
  }

  if (!params) return null;

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>

        <ScreenHeader
          title={params.label}
          onBack={onClose}
          rightLabel="Save"
          onRight={handleSave}
        />

        <View style={styles.body}>
          <Text style={styles.fieldLabel}>{params.label}</Text>
          <View style={styles.inputWrap}>
            <TextInput
              ref={inputRef}
              style={styles.input}
              value={value}
              onChangeText={setValue}
              keyboardType={params.keyboardType ?? 'default'}
              returnKeyType="done"
              onSubmitEditing={handleSave}
              autoCapitalize={params.keyboardType === 'decimal-pad' ? 'none' : 'words'}
              selectionColor={colors.accent}
            />
          </View>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleSave}>
            <Text style={styles.primaryBtnTxt}>Save</Text>
          </TouchableOpacity>
        </View>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({

  body:       { flex: 1, paddingHorizontal: 24, paddingTop: 36 },
  fieldLabel: { ...type.label, color: colors.textSub, marginBottom: 12 },
  inputWrap: {
    borderWidth: 1.5, borderColor: colors.glassBorder,
    borderRadius: radius.md, backgroundColor: colors.inputBg, marginBottom: 28,
  },
  input: {
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 20, fontFamily: fonts.regular, color: colors.text,
  },
  primaryBtn:    { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center' },
  primaryBtnTxt: { ...type.body, fontFamily: fonts.semiBold, color: '#fff', fontSize: 16 },
});
