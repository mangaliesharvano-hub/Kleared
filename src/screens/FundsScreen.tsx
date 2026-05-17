import { useCallback, useState } from 'react';
import {
  View, Text, Animated, TouchableOpacity, TextInput,
  StyleSheet, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import FormSheet, { fs } from '../components/FormSheet';
import DeleteLink from '../components/DeleteLink';
import { loadData, saveData } from '../store/storage';
import { AppData, SavingsPot } from '../types';
import { formatEUR, formatMXN, toMXN } from '../utils/currency';
import { generateId } from '../utils/id';
import { colors, fonts, radius, shadow, type } from '../theme';
import { useScrollY } from '../context/ScrollContext';

const PRESET_BANKS = ['ABN', 'ING', 'ASN', 'Wise', 'SaxoBank', 'Trade Republic', 'Cash', 'Other'];

// ─── Pot form ─────────────────────────────────────────────────────────────────
type PotFormData = {
  name: string;
  amountEUR: number;
  currency: 'EUR' | 'MXN';
  type: 'investment' | 'savings';
  destination: string;
};

function PotForm({ initial, visible, onClose, onSave, onDelete }: {
  initial?:  Partial<PotFormData>;
  visible:   boolean;
  onClose:   () => void;
  onSave:    (d: PotFormData) => void;
  onDelete?: () => void;
}) {
  const isEdit = !!initial?.name;
  const initDest   = initial?.destination ?? '';
  const initPreset = PRESET_BANKS.includes(initDest) ? initDest : (initDest ? 'Other' : '');

  const [name,       setName]       = useState(initial?.name ?? '');
  const [amount,     setAmount]     = useState(initial?.amountEUR?.toString() ?? '');
  const [currency,   setCurrency]   = useState<'EUR' | 'MXN'>(initial?.currency ?? 'EUR');
  const [potType,    setPotType]    = useState<'investment' | 'savings'>(initial?.type ?? 'investment');
  const [bank,       setBank]       = useState(initPreset);
  const [customBank, setCustomBank] = useState(initPreset === 'Other' ? initDest : '');

  function submit() {
    if (!name.trim()) { Alert.alert('Missing name', 'Please enter a name.'); return; }
    const n = parseFloat(amount.replace(',', '.'));
    if (isNaN(n) || n < 0) { Alert.alert('Invalid amount', 'Please enter a valid amount.'); return; }
    const destination = bank === 'Other' ? customBank.trim() : bank;
    if (!destination) { Alert.alert('Missing bank', 'Please select or enter a bank.'); return; }
    onSave({ name: name.trim(), amountEUR: n, currency, type: potType, destination });
  }

  return (
    <FormSheet visible={visible} onClose={onClose} title={isEdit ? 'Edit Pot' : 'New Pot'}>
      <Text style={fs.label}>Name</Text>
      <TextInput
        style={fs.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Emergency Fund, S&P 500…"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="words"
      />

      <Text style={fs.label}>Type</Text>
      <View style={fs.pillRow}>
        {([
          { key: 'investment', label: 'Investment' },
          { key: 'savings',    label: 'Savings'    },
        ] as const).map(({ key, label }) => (
          <TouchableOpacity key={key} style={[fs.pill, potType === key && fs.pillOn]} onPress={() => setPotType(key)}>
            <Text style={[fs.pillTxt, potType === key && fs.pillTxtOn]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={fs.label}>Amount</Text>
      <View style={fs.amountRow}>
        <View style={fs.amountWrap}>
          <Text style={fs.currSymbol}>{currency === 'MXN' ? 'MX$' : '€'}</Text>
          <TextInput
            style={fs.amountInput}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            selectTextOnFocus
          />
        </View>
        <View style={fs.currToggle}>
          {(['EUR', 'MXN'] as const).map((c) => (
            <TouchableOpacity key={c} style={[fs.pill, currency === c && fs.pillOn]} onPress={() => setCurrency(c)}>
              <Text style={[fs.pillTxt, currency === c && fs.pillTxtOn]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <Text style={fs.label}>Bank / Account</Text>
      <View style={fs.pillRow}>
        {PRESET_BANKS.map((b) => (
          <TouchableOpacity key={b} style={[fs.pill, bank === b && fs.pillOn]} onPress={() => setBank(b)}>
            <Text style={[fs.pillTxt, bank === b && fs.pillTxtOn]}>{b}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {bank === 'Other' && (
        <TextInput
          style={[fs.input, { marginTop: 10 }]}
          value={customBank}
          onChangeText={setCustomBank}
          placeholder="Enter bank or broker name"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="words"
        />
      )}

      <TouchableOpacity style={fs.primaryBtn} onPress={submit}>
        <Text style={fs.primaryBtnTxt}>{isEdit ? 'Save Changes' : 'Add Pot'}</Text>
      </TouchableOpacity>

      {onDelete && (
        <DeleteLink
          label="Delete Pot"
          onPress={() => Alert.alert('Delete', 'This will permanently delete this pot.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: onDelete },
          ])}
        />
      )}
    </FormSheet>
  );
}

// ─── Pot card ─────────────────────────────────────────────────────────────────
// Color palette: investment = ocean blue, savings = teal/green
const POT_PALETTE = {
  investment: {
    spot:    ['rgba(50,110,230,0.22)',  'rgba(50,110,230,0.00)']  as [string, string],
    badge:   'rgba(50,110,230,0.20)',
    badgeTxt: '#60A5FA',
    label:   'Investment',
  },
  savings: {
    spot:    ['rgba(20,160,140,0.22)', 'rgba(20,160,140,0.00)']  as [string, string],
    badge:   'rgba(20,160,140,0.20)',
    badgeTxt: '#2DD4BF',
    label:   'Savings',
  },
};

function PotCard({ pot, rate, onPress }: { pot: SavingsPot; rate: number; onPress: () => void }) {
  const palette = POT_PALETTE[pot.type] ?? POT_PALETTE.savings;
  const eurAmt  = formatEUR(pot.amountEUR);
  const mxnAmt  = formatMXN(toMXN(pot.amountEUR, rate));

  return (
    <TouchableOpacity style={styles.potCard} onPress={onPress} activeOpacity={0.82}>
      <BlurView intensity={45} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.potCardOverlay} pointerEvents="none" />
      <LinearGradient
        colors={palette.spot}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill} pointerEvents="none"
      />
      <LinearGradient
        colors={['rgba(255,255,255,0.07)', 'rgba(255,255,255,0.00)']}
        start={{ x: 1, y: 0 }} end={{ x: 0.3, y: 1 }}
        style={StyleSheet.absoluteFill} pointerEvents="none"
      />

      <View style={styles.potCardInner}>
        <View style={styles.potCardHdr}>
          <View style={{ flex: 1 }}>
            <Text style={styles.potName}>{pot.name}</Text>
            <Text style={styles.potDest}>{pot.destination}</Text>
          </View>
          <View style={[styles.potBadge, { backgroundColor: palette.badge }]}>
            <Text style={[styles.potBadgeTxt, { color: palette.badgeTxt }]}>{palette.label}</Text>
          </View>
        </View>

        <View style={styles.potAmtRow}>
          <Text style={styles.potAmt}>{mxnAmt}</Text>
          <Text style={styles.potAmtSub}>{eurAmt}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function FundsScreen() {
  const [data,       setData]      = useState<AppData | null>(null);
  const [addingPot,  setAddingPot] = useState(false);
  const [editingPot, setEditingPot] = useState<SavingsPot | null>(null);
  const scrollY = useScrollY();

  useFocusEffect(useCallback(() => { loadData().then(setData); }, []));

  async function persist(updated: AppData) { setData(updated); await saveData(updated); }

  async function handleAddPot(form: PotFormData) {
    if (!data) return;
    await persist({ ...data, savingsPots: [...data.savingsPots, { id: generateId(), ...form }] });
    setAddingPot(false);
  }

  async function handleEditPot(form: PotFormData) {
    if (!data || !editingPot) return;
    await persist({ ...data, savingsPots: data.savingsPots.map(p => p.id === editingPot.id ? { ...p, ...form } : p) });
    setEditingPot(null);
  }

  async function handleDeletePot(id: string) {
    if (!data) return;
    await persist({ ...data, savingsPots: data.savingsPots.filter(p => p.id !== id) });
  }

  if (!data) return null;

  const { savingsPots, settings } = data;
  const rate = settings.exchangeRate;

  const investments  = savingsPots.filter(p => p.type === 'investment');
  const savings      = savingsPots.filter(p => p.type === 'savings');
  const investTotal  = investments.reduce((s, p) => s + p.amountEUR, 0);
  const savingsTotal = savings.reduce((s, p) => s + p.amountEUR, 0);
  const grandTotal   = investTotal + savingsTotal;

  return (
    <SafeAreaView style={styles.container}>
      <Animated.ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true },
        )}
        scrollEventThrottle={16}
      >
        {/* ── Page header ── */}
        <View style={styles.pageHdr}>
          <Text style={styles.title}>Funds</Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => setAddingPot(true)} activeOpacity={0.8}>
            <Text style={styles.addBtnTxt}>+ New</Text>
          </TouchableOpacity>
        </View>

        {/* ── Summary card ── */}
        <View style={styles.summaryCard}>
          <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.summaryOverlay} pointerEvents="none" />
          <LinearGradient
            colors={['rgba(50,110,230,0.16)', 'rgba(50,110,230,0.00)']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill} pointerEvents="none"
          />
          <LinearGradient
            colors={['rgba(255,255,255,0.09)', 'rgba(255,255,255,0.00)']}
            start={{ x: 1, y: 0 }} end={{ x: 0.4, y: 1 }}
            style={StyleSheet.absoluteFill} pointerEvents="none"
          />

          <View style={styles.summaryInner}>
            <Text style={styles.summaryLabel}>Total Portfolio</Text>
            <Text style={styles.summaryTotal}>{formatMXN(toMXN(grandTotal, rate))}</Text>
            <Text style={styles.summaryTotalSub}>{formatEUR(grandTotal)}</Text>

            <View style={styles.summaryCols}>
              <View style={styles.summaryCol}>
                <Text style={styles.summaryColAmt}>{formatEUR(investTotal)}</Text>
                <Text style={styles.summaryColLabel}>Investments</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryCol}>
                <Text style={styles.summaryColAmt}>{formatEUR(savingsTotal)}</Text>
                <Text style={styles.summaryColLabel}>Savings</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Investment pots ── */}
        {investments.length > 0 && (
          <>
            <Text style={styles.sectionHdr}>Investments</Text>
            {investments.map(pot => (
              <PotCard key={pot.id} pot={pot} rate={rate} onPress={() => setEditingPot(pot)} />
            ))}
          </>
        )}

        {/* ── Savings pots ── */}
        {savings.length > 0 && (
          <>
            <Text style={styles.sectionHdr}>Savings</Text>
            {savings.map(pot => (
              <PotCard key={pot.id} pot={pot} rate={rate} onPress={() => setEditingPot(pot)} />
            ))}
          </>
        )}

        {savingsPots.length === 0 && (
          <Text style={styles.empty}>Tap + New to add your first investment or savings pot</Text>
        )}
      </Animated.ScrollView>

      {/* ── Forms ── */}
      <PotForm
        visible={addingPot}
        onClose={() => setAddingPot(false)}
        onSave={handleAddPot}
      />
      <PotForm
        key={editingPot?.id ?? 'ep'}
        visible={!!editingPot}
        onClose={() => setEditingPot(null)}
        initial={editingPot ?? undefined}
        onSave={handleEditPot}
        onDelete={editingPot ? () => { handleDeletePot(editingPot.id); setEditingPot(null); } : undefined}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll:    { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 140 },

  // Page header
  pageHdr:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title:     { ...type.title, color: colors.text },
  addBtn:    { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: 'rgba(224,112,31,0.16)', borderWidth: 1, borderColor: colors.accent },
  addBtnTxt: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.accent },

  // Summary card
  summaryCard: {
    borderRadius: radius.xl, overflow: 'hidden', marginBottom: 24,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
    ...shadow.card,
  },
  summaryOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,15,12,0.55)' },
  summaryInner:   { padding: 24 },
  summaryLabel:   { fontFamily: fonts.regular, fontSize: 11, lineHeight: 14, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
  summaryTotal:   { fontFamily: fonts.semiBold, fontSize: 32, lineHeight: 38, color: colors.text, letterSpacing: -0.8 },
  summaryTotalSub:{ fontFamily: fonts.regular, fontSize: 14, lineHeight: 18, color: colors.textMuted, marginTop: 2, marginBottom: 20 },

  summaryCols:    { flexDirection: 'row', alignItems: 'center' },
  summaryDivider: { width: 1, height: 32, backgroundColor: 'rgba(255,255,255,0.12)', marginHorizontal: 20 },
  summaryCol:     { flex: 1 },
  summaryColAmt:  { fontFamily: fonts.medium, fontSize: 17, lineHeight: 22, color: colors.text, letterSpacing: -0.3 },
  summaryColLabel:{ fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.textMuted, marginTop: 2 },

  // Section headers
  sectionHdr: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.textSub, marginBottom: 10, marginTop: 4 },

  // Pot card
  potCard: {
    borderRadius: radius.lg, overflow: 'hidden', marginBottom: 12,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    ...shadow.glass,
  },
  potCardOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,15,12,0.50)' },
  potCardInner:   { padding: 18 },
  potCardHdr:     { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  potName:        { fontFamily: fonts.medium, fontSize: 17, lineHeight: 22, color: colors.text, letterSpacing: -0.1 },
  potDest:        { fontFamily: fonts.regular, fontSize: 13, lineHeight: 17, color: colors.textMuted, marginTop: 2 },
  potBadge:       { borderRadius: radius.sm, paddingHorizontal: 9, paddingVertical: 4, marginLeft: 10 },
  potBadgeTxt:    { fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, letterSpacing: 0.4, textTransform: 'uppercase' },
  potAmtRow:      { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  potAmt:         { fontFamily: fonts.semiBold, fontSize: 22, lineHeight: 26, color: colors.text, letterSpacing: -0.5 },
  potAmtSub:      { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.textMuted },

  empty: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.textMuted, textAlign: 'center', paddingTop: 48 },
});
