import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadData, saveData } from '../store/storage';
import { DEFAULT_DATA } from '../constants/defaultData';
import { colors, fonts, radius, type } from '../theme';
import ScreenHeader from '../components/ScreenHeader';

const PALETTE = [
  '#C0581A', '#E8906A', '#B8762A', '#D4A017',
  '#2E7D52', '#2C6E7A', '#4A6FA5', '#7B4EA0',
  '#8B5030', '#C0392B', '#5D4037', '#37474F',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function ColorPickerScreen({ onClose }: { onClose: () => void }) {
  const [ownerName, setOwnerName] = useState('');
  const [selected,  setSelected]  = useState(DEFAULT_DATA.settings.avatarColor);
  const [original,  setOriginal]  = useState(DEFAULT_DATA.settings.avatarColor);

  useEffect(() => {
    loadData().then((d) => {
      setOwnerName(d.settings.ownerName ?? DEFAULT_DATA.settings.ownerName);
      const c = d.settings.avatarColor ?? DEFAULT_DATA.settings.avatarColor;
      setSelected(c); setOriginal(c);
    });
  }, []);

  async function handleSave() {
    const data = await loadData();
    await saveData({ ...data, settings: { ...data.settings, avatarColor: selected } });
    onClose();
  }

  const initials = getInitials(ownerName);
  const changed  = selected !== original;

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>

      <ScreenHeader
        title="Avatar colour"
        onBack={onClose}
        rightLabel="Save"
        onRight={handleSave}
        rightDisabled={!changed}
      />

      <View style={styles.body}>

        <View style={styles.preview}>
          <View style={[styles.avatarCircle, { backgroundColor: selected }]}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
          <Text style={styles.previewName}>{ownerName || '—'}</Text>
          <Text style={styles.previewHint}>Tap a colour to preview</Text>
        </View>

        <Text style={styles.gridLabel}>Choose a colour</Text>
        <View style={styles.grid}>
          {PALETTE.map((c) => (
            <TouchableOpacity
              key={c}
              onPress={() => setSelected(c)}
              activeOpacity={0.8}
              style={[styles.swatch, { backgroundColor: c }, selected === c && styles.swatchActive]}
            >
              {selected === c && <Text style={styles.check}>✓</Text>}
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, !changed && { opacity: 0.45 }]}
          onPress={handleSave}
          disabled={!changed}
        >
          <Text style={styles.primaryBtnTxt}>Save colour</Text>
        </TouchableOpacity>
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({

  body: { flex: 1, paddingHorizontal: 24, paddingTop: 32 },

  preview:        { alignItems: 'center', marginBottom: 36 },
  avatarCircle:   {
    width: 96, height: 96, borderRadius: 48,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.20, shadowRadius: 12, elevation: 8,
  },
  avatarInitials: { fontSize: 34, fontFamily: fonts.semiBold, color: '#fff', letterSpacing: 1 },
  previewName:    { ...type.heading, color: colors.text, marginBottom: 4 },
  previewHint:    { fontSize: 12, color: colors.textMuted },

  gridLabel: { ...type.label, color: colors.textSub, marginBottom: 14 },
  grid:      { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 36 },
  swatch:    { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  swatchActive: { borderWidth: 3, borderColor: 'rgba(44,18,6,0.40)', transform: [{ scale: 1.1 }] },
  check:     { fontSize: 20, color: '#fff', fontFamily: fonts.bold },

  primaryBtn:    { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center' },
  primaryBtnTxt: { ...type.body, fontFamily: fonts.semiBold, color: '#fff', fontSize: 16 },
});
