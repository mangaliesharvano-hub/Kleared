import { type ReactNode, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { loadData, saveData } from '../store/storage';
import { DEFAULT_DATA } from '../constants/defaultData';
import { AppData } from '../types';
import { colors, fonts, radius, shadow, type } from '../theme';
import { InlineSlide }  from '../components/SlideScreen';
import ScreenHeader     from '../components/ScreenHeader';
import EditFieldScreen   from './EditFieldScreen';
import ColorPickerScreen from './ColorPickerScreen';

type EditParams = { fieldKey: string; label: string; keyboardType?: 'default' | 'decimal-pad' };

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.cardWrap}>
        <BlurView intensity={30} tint="light" style={styles.cardBlur}>
          <View style={styles.cardInner}>{children}</View>
        </BlurView>
      </View>
    </View>
  );
}

function NavRow({ label, value, onPress, last = false }: {
  label: string; value?: string; onPress: () => void; last?: boolean;
}) {
  return (
    <TouchableOpacity style={[styles.row, last && styles.rowLast]} onPress={onPress} activeOpacity={0.7}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowRight}>
        {value ? <Text style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}
        <Text style={styles.rowChevron}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

function InfoRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function ActionRow({ label, sub, onPress, danger = false, last = false }: {
  label: string; sub: string; onPress: () => void; danger?: boolean; last?: boolean;
}) {
  return (
    <TouchableOpacity style={[styles.row, last && styles.rowLast]} onPress={onPress} activeOpacity={0.7}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, danger && { color: colors.expense }]}>{label}</Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      <Text style={styles.rowChevron}>›</Text>
    </TouchableOpacity>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function SettingsScreen({ onClose }: { onClose: () => void }) {
  const [data, setData]               = useState<AppData | null>(null);
  const [editParams, setEditParams]   = useState<EditParams | null>(null);
  const [showPicker, setShowPicker]   = useState(false);
  const [refreshKey, setRefreshKey]   = useState(0);

  useEffect(() => { loadData().then(setData); }, [refreshKey]);

  function refresh() { setRefreshKey(k => k + 1); }

  async function resetMonth() {
    if (!data) return;
    Alert.alert('Reset Month', 'Clear all envelope transactions?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset', style: 'destructive', onPress: async () => {
          const now = new Date();
          const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
          const updated: AppData = {
            ...data,
            settings: { ...data.settings, currentMonth },
            envelopes: data.envelopes.map(e => ({ ...e, transactions: [] })),
          };
          await saveData(updated);
          setData(updated);
          Alert.alert('Done', 'Month reset.');
        },
      },
    ]);
  }

  async function factoryReset() {
    Alert.alert('Factory Reset', 'Restore all data to spreadsheet defaults?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset Everything', style: 'destructive', onPress: async () => {
          await saveData(DEFAULT_DATA);
          setData(DEFAULT_DATA);
          Alert.alert('Done', 'Restored to defaults.');
        },
      },
    ]);
  }

  if (!data) return null;
  const { settings } = data;
  const initials    = getInitials(settings.ownerName   ?? DEFAULT_DATA.settings.ownerName);
  const avatarColor = settings.avatarColor ?? DEFAULT_DATA.settings.avatarColor;
  const monthLabel  = new Date(settings.currentMonth + '-01')
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>

        <ScreenHeader title="Profile & Settings" onBack={onClose} />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* ── Profile hero ── */}
          <TouchableOpacity style={styles.profileHero} onPress={() => setShowPicker(true)} activeOpacity={0.8}>
            <View style={[styles.avatarCircle, { backgroundColor: avatarColor }]}>
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>
            <View style={styles.editBadge}>
              <Text style={styles.editBadgeText}>✎</Text>
            </View>
            <Text style={styles.heroName}>{settings.ownerName ?? DEFAULT_DATA.settings.ownerName}</Text>
            <Text style={styles.heroSub}>{settings.displayName ?? DEFAULT_DATA.settings.displayName}</Text>
          </TouchableOpacity>

          <Section title="Profile">
            <NavRow
              label="Your name"
              value={settings.ownerName ?? DEFAULT_DATA.settings.ownerName}
              onPress={() => setEditParams({ fieldKey: 'ownerName', label: 'Your name' })}
            />
            <NavRow
              label="Account name"
              value={settings.displayName ?? DEFAULT_DATA.settings.displayName}
              onPress={() => setEditParams({ fieldKey: 'displayName', label: 'Account name' })}
              last
            />
          </Section>

          <Section title="Financial">
            <NavRow
              label="EUR / MXN rate"
              value={settings.exchangeRate.toFixed(2)}
              onPress={() => setEditParams({ fieldKey: 'exchangeRate', label: 'EUR / MXN rate', keyboardType: 'decimal-pad' })}
            />
            <InfoRow label="Current period" value={monthLabel} last />
          </Section>

          <Section title="Data management">
            <ActionRow label="Reset month"   sub="Clear all envelope transactions" onPress={resetMonth} />
            <ActionRow label="Factory reset" sub="Restore everything to defaults"  onPress={factoryReset} danger last />
          </Section>

        </ScrollView>
      </SafeAreaView>

      {/* ── Sub-screens slide over Settings ── */}
      <InlineSlide
        visible={!!editParams}
        onHide={() => setEditParams(null)}
      >
        <EditFieldScreen
          params={editParams}
          onClose={() => { setEditParams(null); refresh(); }}
        />
      </InlineSlide>

      <InlineSlide
        visible={showPicker}
        onHide={() => setShowPicker(false)}
      >
        <ColorPickerScreen
          onClose={() => { setShowPicker(false); refresh(); }}
        />
      </InlineSlide>
    </View>
  );
}

const styles = StyleSheet.create({

  scroll: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 60 },

  profileHero:    { alignItems: 'center', marginBottom: 36 },
  avatarCircle:   {
    width: 84, height: 84, borderRadius: 42,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18, shadowRadius: 10, elevation: 8,
  },
  avatarInitials: { fontSize: 30, fontFamily: fonts.semiBold, color: '#fff', letterSpacing: 1 },
  editBadge: {
    position: 'absolute', top: 54, right: '50%', marginRight: -54,
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#fff',
  },
  editBadgeText: { fontSize: 12, color: '#fff', lineHeight: 16 },
  heroName: { fontSize: 22, fontFamily: fonts.semiBold, color: colors.text, letterSpacing: -0.3, marginBottom: 4, textAlign: 'center' },
  heroSub:  { ...type.sub, color: colors.textSub },

  section:      { marginBottom: 24 },
  sectionTitle: { ...type.label, color: colors.textSub, marginBottom: 8, paddingLeft: 4 },
  cardWrap: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder, ...shadow.glass },
  cardBlur:  { width: '100%' },
  cardInner: { backgroundColor: colors.glass },

  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 15,
    borderBottomWidth: 1, borderBottomColor: 'rgba(44,18,6,0.06)', minHeight: 52,
  },
  rowLast:    { borderBottomWidth: 0 },
  rowLabel:   { ...type.body, fontFamily: fonts.medium, color: colors.text, flex: 1 },
  rowRight:   { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '55%' },
  rowValue:   { ...type.body, color: colors.textSub, textAlign: 'right', flexShrink: 1 },
  rowChevron: { fontSize: 20, color: colors.textMuted },
  rowSub:     { fontSize: 12, color: colors.textMuted, marginTop: 2 },
});
