import { Fragment, useCallback, useState } from 'react';
import {
  View, Text, Animated, TouchableOpacity, Modal,
  TextInput, ScrollView, StyleSheet, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { useFocusEffect } from '@react-navigation/native';
import { loadData, saveData } from '../store/storage';
import { AppData, SavingsPot } from '../types';
import { formatEUR, formatMXN, toMXN } from '../utils/currency';
import { generateId } from '../utils/id';
import { colors, radius, shadow, type } from '../theme';
import SwipeableRow from '../components/SwipeableRow';
import { useScrollY } from '../context/ScrollContext';

// ─── Preset bank list ─────────────────────────────────────────────────────────
const PRESET_BANKS = ['ABN', 'ING', 'ASN', 'Wise', 'SaxoBank', 'Cash'];

// ─── Add / Edit form (page sheet) ────────────────────────────────────────────
type PotFormData = { name: string; amountEUR: number; type: 'investment' | 'savings'; destination: string };

function PotForm({ initial, title, visible, onClose, onSave }: {
  initial?: Partial<PotFormData>;
  title:    string;
  visible:  boolean;
  onClose:  () => void;
  onSave:   (data: PotFormData) => void;
}) {
  const initDest   = initial?.destination ?? '';
  const initPreset = PRESET_BANKS.includes(initDest) ? initDest : (initDest ? 'Other' : '');

  const [name,       setName]       = useState(initial?.name       ?? '');
  const [amount,     setAmount]     = useState(initial?.amountEUR?.toString() ?? '');
  const [potType,    setPotType]    = useState<'investment' | 'savings'>(initial?.type ?? 'savings');
  const [bank,       setBank]       = useState(initPreset);
  const [customBank, setCustomBank] = useState(initPreset === 'Other' ? initDest : '');

  // Reset form when opening with new initial values
  const resetTo = (init?: Partial<PotFormData>) => {
    const d    = init?.destination ?? '';
    const pre  = PRESET_BANKS.includes(d) ? d : (d ? 'Other' : '');
    setName(init?.name ?? '');
    setAmount(init?.amountEUR?.toString() ?? '');
    setPotType(init?.type ?? 'savings');
    setBank(pre);
    setCustomBank(pre === 'Other' ? d : '');
  };

  function submit() {
    if (!name.trim()) { Alert.alert('Missing name', 'Please enter a name for this pot.'); return; }
    const n = parseFloat(amount.replace(',', '.'));
    if (isNaN(n) || n < 0) { Alert.alert('Invalid amount', 'Please enter a valid amount.'); return; }
    const destination = bank === 'Other' ? customBank.trim() : bank;
    if (!destination) { Alert.alert('Missing bank', 'Please select or enter a bank.'); return; }
    onSave({ name: name.trim(), amountEUR: n, type: potType, destination });
  }

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.sheetRoot}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>

          {/* Header */}
          <View style={styles.sheetHeader}>
            <TouchableOpacity onPress={onClose} style={styles.sheetSideBtn}>
              <Text style={styles.sheetCancelTxt}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.sheetTitle}>{title}</Text>
            <TouchableOpacity onPress={submit} style={[styles.sheetSideBtn, { alignItems: 'flex-end' }]}>
              <Text style={styles.sheetSaveTxt}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">

            {/* Name */}
            <Text style={styles.fieldLabel}>Name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Emergency Fund"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
            />

            {/* Amount */}
            <Text style={styles.fieldLabel}>Amount (EUR)</Text>
            <View style={styles.amountWrap}>
              <Text style={styles.currSymbol}>€</Text>
              <TextInput
                style={styles.amountInput}
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={setAmount}
                placeholder="0.00"
                placeholderTextColor={colors.textMuted}
                returnKeyType="done"
                selectionColor={colors.accent}
              />
            </View>

            {/* Category */}
            <Text style={styles.fieldLabel}>Category</Text>
            <View style={styles.pillRow}>
              {([
                { key: 'savings',    label: 'Savings Pot'  },
                { key: 'investment', label: 'Investment'   },
              ] as const).map(({ key, label }) => (
                <TouchableOpacity
                  key={key}
                  style={[styles.pill, potType === key && styles.pillOn]}
                  onPress={() => setPotType(key)}
                >
                  <Text style={[styles.pillTxt, potType === key && styles.pillTxtOn]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Bank */}
            <Text style={styles.fieldLabel}>Bank / Account</Text>
            <View style={styles.pillRow}>
              {[...PRESET_BANKS, 'Other'].map((b) => (
                <TouchableOpacity
                  key={b}
                  style={[styles.pill, bank === b && styles.pillOn]}
                  onPress={() => setBank(b)}
                >
                  <Text style={[styles.pillTxt, bank === b && styles.pillTxtOn]}>{b}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {bank === 'Other' && (
              <TextInput
                style={[styles.input, { marginTop: 10 }]}
                value={customBank}
                onChangeText={setCustomBank}
                placeholder="Enter bank or account name"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="words"
              />
            )}

            <TouchableOpacity style={[styles.primaryBtn, { marginTop: 28 }]} onPress={submit}>
              <Text style={styles.primaryBtnTxt}>{title}</Text>
            </TouchableOpacity>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── Pot row (tap to edit, swipe left to delete) ─────────────────────────────
function PotRow({ pot, rate, onEdit, onDelete }: {
  pot: SavingsPot; rate: number; onEdit: () => void; onDelete: () => void;
}) {
  return (
    <SwipeableRow onDelete={onDelete}>
      <TouchableOpacity style={styles.row} onPress={onEdit} activeOpacity={0.75}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowName}>{pot.name}</Text>
          <Text style={styles.rowSub}>{pot.destination}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.rowEUR}>{formatEUR(pot.amountEUR)}</Text>
          <Text style={styles.rowMXN}>{formatMXN(toMXN(pot.amountEUR, rate))}</Text>
        </View>
      </TouchableOpacity>
    </SwipeableRow>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function SavingsScreen() {
  const [data,    setData]    = useState<AppData | null>(null);
  const [editing, setEditing] = useState<SavingsPot | null>(null);
  const [adding,  setAdding]  = useState(false);

  useFocusEffect(useCallback(() => { loadData().then(setData); }, []));

  async function persistPots(pots: SavingsPot[]) {
    if (!data) return;
    const updated = { ...data, savingsPots: pots };
    setData(updated);
    await saveData(updated);
  }

  async function handleAdd(form: PotFormData) {
    if (!data) return;
    const newPot: SavingsPot = { id: generateId(), ...form };
    await persistPots([...data.savingsPots, newPot]);
    setAdding(false);
  }

  async function handleEdit(form: PotFormData) {
    if (!data || !editing) return;
    await persistPots(data.savingsPots.map((p) => p.id === editing.id ? { ...p, ...form } : p));
    setEditing(null);
  }

  async function handleDelete(id: string) {
    if (!data) return;
    await persistPots(data.savingsPots.filter((p) => p.id !== id));
  }

  const scrollY = useScrollY();
  if (!data) return null;
  const { savingsPots, settings } = data;
  const rate        = settings.exchangeRate;
  const investments = savingsPots.filter((p) => p.type === 'investment');
  const savings     = savingsPots.filter((p) => p.type === 'savings');
  const total       = savingsPots.reduce((s, p) => s + p.amountEUR, 0);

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
        <Text style={styles.title}>Savings & Investments</Text>

        {([
          { label: 'Investments', pots: investments },
          { label: 'Savings Pots', pots: savings },
        ] as const).map(({ label, pots }) => (
          <Fragment key={label}>
            <Text style={styles.sectionLabel}>{label}</Text>
            <View style={styles.cardWrap}>
              <BlurView intensity={40} tint="light" style={styles.cardBlur}>
                <View style={styles.cardInner}>
                  {pots.length === 0
                    ? <Text style={styles.empty}>None yet — tap + to add one</Text>
                    : pots.map((p) => (
                        <PotRow
                          key={p.id}
                          pot={p}
                          rate={rate}
                          onEdit={() => setEditing(p)}
                          onDelete={() => handleDelete(p.id)}
                        />
                      ))}
                </View>
              </BlurView>
            </View>
          </Fragment>
        ))}

        {/* Total — auto-calculated */}
        <View style={styles.totalWrap}>
          <BlurView intensity={50} tint="light" style={styles.cardBlur}>
            <View style={[styles.cardInner, { alignItems: 'center', paddingVertical: 22 }]}>
              <Text style={styles.totalLabel}>Total Allocated</Text>
              <Text style={styles.totalEUR}>{formatEUR(total)}</Text>
              <Text style={styles.totalMXN}>{formatMXN(toMXN(total, rate))}</Text>
            </View>
          </BlurView>
        </View>
      </Animated.ScrollView>

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={() => setAdding(true)}>
        <Text style={styles.fabTxt}>+ Add</Text>
      </TouchableOpacity>

      {/* Add form */}
      <PotForm
        title="Add pot"
        visible={adding}
        onClose={() => setAdding(false)}
        onSave={handleAdd}
      />

      {/* Edit form */}
      <PotForm
        key={editing?.id}
        title="Edit pot"
        visible={!!editing}
        initial={editing ?? undefined}
        onClose={() => setEditing(null)}
        onSave={handleEdit}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container:    { flex: 1 },
  scroll:       { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 160 },
  title:        { ...type.title, color: colors.text, marginBottom: 20 },
  sectionLabel: { ...type.label, color: colors.textSub, marginBottom: 10 },

  cardWrap:  { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder, marginBottom: 20, ...shadow.glass },
  cardBlur:  { width: '100%' },
  cardInner: { backgroundColor: colors.glass, paddingHorizontal: 16 },
  totalWrap: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder, ...shadow.glass },

  row:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowName: { ...type.body, color: colors.text },
  rowSub:  { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  rowEUR:  { ...type.body, fontWeight: '500', color: colors.text },
  rowMXN:  { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  empty:     { ...type.sub, color: colors.textMuted, paddingVertical: 16, textAlign: 'center' },

  totalLabel: { ...type.label, color: colors.textSub },
  totalEUR:   { fontSize: 32, fontWeight: '400', color: colors.text, letterSpacing: -0.5, marginTop: 8 },
  totalMXN:   { ...type.sub, color: colors.textMuted, marginTop: 4 },

  fab:    { position: 'absolute', bottom: 110, right: 24, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 26, paddingVertical: 14, ...shadow.glass },
  fabTxt: { ...type.body, fontWeight: '600', color: '#fff' },

  // Page-sheet form
  sheetRoot:    { flex: 1, backgroundColor: colors.bg },
  sheetHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  sheetSideBtn: { width: 70 },
  sheetCancelTxt: { ...type.body, color: colors.textSub },
  sheetTitle:   { ...type.heading, color: colors.text, flex: 1, textAlign: 'center' },
  sheetSaveTxt: { ...type.body, fontWeight: '600', color: colors.accent },
  sheetBody:    { padding: 20, paddingBottom: 40 },

  fieldLabel: { ...type.label, color: colors.textSub, marginTop: 20, marginBottom: 8 },

  input: {
    borderWidth: 1.5, borderColor: colors.glassBorder,
    borderRadius: radius.md, backgroundColor: colors.inputBg,
    paddingHorizontal: 16, paddingVertical: 14,
    ...type.body, color: colors.text,
  },

  amountWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: colors.glassBorder,
    borderRadius: radius.md, backgroundColor: colors.inputBg,
    paddingHorizontal: 16,
  },
  currSymbol:  { fontSize: 20, fontWeight: '500', color: colors.textSub, marginRight: 8 },
  amountInput: { flex: 1, paddingVertical: 14, fontSize: 22, fontWeight: '400', color: colors.text },

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill:    { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg },
  pillOn:  { backgroundColor: colors.accent, borderColor: colors.accent },
  pillTxt: { ...type.body, fontWeight: '500', color: colors.textSub },
  pillTxtOn: { color: '#fff' },

  primaryBtn:    { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center' },
  primaryBtnTxt: { ...type.body, fontWeight: '600', color: '#fff', fontSize: 16 },
});
