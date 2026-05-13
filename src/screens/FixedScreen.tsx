import { useCallback, useState } from 'react';
import {
  View, Text, Animated, TouchableOpacity, Modal,
  TextInput, ScrollView, StyleSheet, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { useFocusEffect } from '@react-navigation/native';
import { loadData, saveData } from '../store/storage';
import { AppData, FixedExpense } from '../types';
import { formatEUR, formatMXN, toMXN } from '../utils/currency';
import { generateId } from '../utils/id';
import { colors, radius, shadow, type } from '../theme';
import { useScrollY } from '../context/ScrollContext';
import SwipeableRow from '../components/SwipeableRow';

const PRESET_ACCOUNTS = ['ASN', 'ABN', 'ING', 'Wise', 'Cash'];

// ─── Add / Edit form (page sheet) ────────────────────────────────────────────
type FormData = { name: string; amountEUR: number; currency: 'EUR' | 'MXN'; account: string };

function ExpenseForm({ initial, title, visible, onClose, onSave }: {
  initial?:  Partial<FormData>;
  title:     string;
  visible:   boolean;
  onClose:   () => void;
  onSave:    (data: FormData) => void;
}) {
  const initAcc   = initial?.account ?? '';
  const initPreset = PRESET_ACCOUNTS.includes(initAcc) ? initAcc : (initAcc ? 'Other' : '');

  const [name,       setName]       = useState(initial?.name       ?? '');
  const [amount,     setAmount]     = useState(initial?.amountEUR?.toString() ?? '');
  const [currency,   setCurrency]   = useState<'EUR' | 'MXN'>(initial?.currency   ?? 'EUR');
  const [account,    setAccount]    = useState(initPreset);
  const [customAcct, setCustomAcct] = useState(initPreset === 'Other' ? initAcc : '');

  function submit() {
    if (!name.trim()) { Alert.alert('Missing name', 'Please enter a name.'); return; }
    const n = parseFloat(amount.replace(',', '.'));
    if (isNaN(n) || n <= 0) { Alert.alert('Invalid amount', 'Please enter a valid amount.'); return; }
    const acct = account === 'Other' ? customAcct.trim() : account;
    if (!acct) { Alert.alert('Missing account', 'Please select or enter an account.'); return; }
    onSave({ name: name.trim(), amountEUR: n, currency, account: acct });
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
              placeholder="e.g. Netflix, TotalPlay…"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
            />

            {/* Amount */}
            <Text style={styles.fieldLabel}>Amount (EUR equivalent)</Text>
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

            {/* Currency / section */}
            <Text style={styles.fieldLabel}>Paid in</Text>
            <View style={styles.pillRow}>
              {(['EUR', 'MXN'] as const).map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[styles.pill, currency === c && styles.pillOn]}
                  onPress={() => setCurrency(c)}
                >
                  <Text style={[styles.pillTxt, currency === c && styles.pillTxtOn]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Account */}
            <Text style={styles.fieldLabel}>Account</Text>
            <View style={styles.pillRow}>
              {[...PRESET_ACCOUNTS, 'Other'].map((a) => (
                <TouchableOpacity
                  key={a}
                  style={[styles.pill, account === a && styles.pillOn]}
                  onPress={() => setAccount(a)}
                >
                  <Text style={[styles.pillTxt, account === a && styles.pillTxtOn]}>{a}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {account === 'Other' && (
              <TextInput
                style={[styles.input, { marginTop: 10 }]}
                value={customAcct}
                onChangeText={setCustomAcct}
                placeholder="Enter account name"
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

// ─── Section card with swipeable rows ────────────────────────────────────────
function Section({ title, items, rate, total, onEdit, onDelete }: {
  title:    string;
  items:    FixedExpense[];
  rate:     number;
  total:    number;
  onEdit:   (item: FixedExpense) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <>
      <Text style={styles.sectionLabel}>{title}</Text>
      <View style={styles.cardWrap}>
        <BlurView intensity={40} tint="light" style={styles.cardBlur}>
          <View style={styles.cardInner}>
            {items.length === 0
              ? <Text style={styles.empty}>None yet — tap + to add one</Text>
              : items.map((item) => (
                  <SwipeableRow
                    key={item.id}
                    onDelete={() => onDelete(item.id)}
                  >
                    <TouchableOpacity
                      style={styles.row}
                      onPress={() => onEdit(item)}
                      activeOpacity={0.75}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowName}>{item.name}</Text>
                        <Text style={styles.rowSub}>{item.account}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.rowEUR}>{formatEUR(item.amountEUR)}</Text>
                        <Text style={styles.rowMXN}>{formatMXN(toMXN(item.amountEUR, rate))}</Text>
                      </View>
                    </TouchableOpacity>
                  </SwipeableRow>
                ))}

            {/* Subtotal row — extra top spacing separates it from expense rows */}
            <View style={styles.subtotalRow}>
              <Text style={styles.subtotalLabel}>Subtotal</Text>
              <Text style={styles.subtotalValue}>{formatEUR(total)}</Text>
            </View>
          </View>
        </BlurView>
      </View>
    </>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function FixedScreen() {
  const [data,    setData]    = useState<AppData | null>(null);
  const [editing, setEditing] = useState<FixedExpense | null>(null);
  const [adding,  setAdding]  = useState(false);
  const scrollY = useScrollY();

  useFocusEffect(useCallback(() => { loadData().then(setData); }, []));

  async function persist(updated: AppData) {
    setData(updated);
    await saveData(updated);
  }

  function findAndRemove(id: string, d: AppData): AppData {
    return {
      ...d,
      fixedExpensesEUR: d.fixedExpensesEUR.filter((e) => e.id !== id),
      fixedExpensesMXN: d.fixedExpensesMXN.filter((e) => e.id !== id),
    };
  }

  async function handleAdd(form: FormData) {
    if (!data) return;
    const item: FixedExpense = { id: generateId(), ...form };
    const updated = form.currency === 'EUR'
      ? { ...data, fixedExpensesEUR: [...data.fixedExpensesEUR, item] }
      : { ...data, fixedExpensesMXN: [...data.fixedExpensesMXN, item] };
    await persist(updated);
    setAdding(false);
  }

  async function handleEdit(form: FormData) {
    if (!data || !editing) return;
    const item: FixedExpense = { ...editing, ...form };
    // Remove from both arrays then insert into the correct one
    // (handles the case where currency changed and it moves between sections)
    const base    = findAndRemove(editing.id, data);
    const updated = form.currency === 'EUR'
      ? { ...base, fixedExpensesEUR: [...base.fixedExpensesEUR, item] }
      : { ...base, fixedExpensesMXN: [...base.fixedExpensesMXN, item] };
    await persist(updated);
    setEditing(null);
  }

  async function handleDelete(id: string) {
    if (!data) return;
    await persist(findAndRemove(id, data));
  }

  if (!data) return null;
  const { fixedExpensesEUR, fixedExpensesMXN, settings } = data;
  const rate   = settings.exchangeRate;
  const totEUR = fixedExpensesEUR.reduce((s, e) => s + e.amountEUR, 0);
  const totMXN = fixedExpensesMXN.reduce((s, e) => s + e.amountEUR, 0);
  const grand  = totEUR + totMXN;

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
        <Text style={styles.title}>Fixed Expenses</Text>

        <Section
          title="EUR — ASN"
          items={fixedExpensesEUR}
          rate={rate}
          total={totEUR}
          onEdit={setEditing}
          onDelete={handleDelete}
        />
        <Section
          title="MXN — Wise / Cash"
          items={fixedExpensesMXN}
          rate={rate}
          total={totMXN}
          onEdit={setEditing}
          onDelete={handleDelete}
        />

        {/* Grand total */}
        <View style={styles.grandWrap}>
          <BlurView intensity={50} tint="light" style={styles.cardBlur}>
            <View style={[styles.cardInner, { alignItems: 'center', paddingVertical: 22 }]}>
              <Text style={styles.grandLabel}>Grand Total</Text>
              <Text style={styles.grandEUR}>{formatEUR(grand)}</Text>
              <Text style={styles.grandMXN}>{formatMXN(toMXN(grand, rate))}</Text>
            </View>
          </BlurView>
        </View>
      </Animated.ScrollView>

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={() => setAdding(true)}>
        <Text style={styles.fabTxt}>+ Add</Text>
      </TouchableOpacity>

      {/* Add form */}
      <ExpenseForm
        title="Add expense"
        visible={adding}
        onClose={() => setAdding(false)}
        onSave={handleAdd}
      />

      {/* Edit form */}
      <ExpenseForm
        key={editing?.id}
        title="Edit expense"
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
  container: { flex: 1 },
  scroll:    { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 160 },
  title:     { ...type.title, color: colors.text, marginBottom: 20 },
  sectionLabel: { ...type.label, color: colors.textSub, marginBottom: 10 },

  cardWrap:  { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder, marginBottom: 20, ...shadow.glass },
  cardBlur:  { width: '100%' },
  cardInner: { backgroundColor: colors.glass, paddingHorizontal: 16 },
  grandWrap: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder, ...shadow.glass },

  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 0,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  rowName: { ...type.body,  color: colors.text },
  rowSub:  { fontSize: 12,  color: colors.textMuted, marginTop: 2 },
  rowEUR:  { ...type.body,  fontWeight: '500', color: colors.text },
  rowMXN:  { fontSize: 12,  color: colors.textMuted, marginTop: 2 },
  empty:   { ...type.sub, color: colors.textMuted, paddingVertical: 16, textAlign: 'center' },

  // Extra top padding visually separates subtotal from the expense rows
  subtotalRow: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingTop:        18,
    paddingBottom:     16,
    borderTopWidth:    1,
    borderTopColor:    colors.divider,
    marginTop:         2,
  },
  subtotalLabel: { ...type.body, color: colors.textSub },
  subtotalValue: { ...type.body, fontWeight: '500', color: colors.text },

  grandLabel: { ...type.label, color: colors.textSub },
  grandEUR:   { fontSize: 32, fontWeight: '400', color: colors.text, letterSpacing: -0.5, marginTop: 8 },
  grandMXN:   { ...type.sub, color: colors.textMuted, marginTop: 4 },

  fab:    { position: 'absolute', bottom: 110, right: 24, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 26, paddingVertical: 14, ...shadow.glass },
  fabTxt: { ...type.body, fontWeight: '600', color: '#fff' },

  // Page-sheet form
  sheetRoot:   { flex: 1, backgroundColor: colors.bg },
  sheetHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  sheetSideBtn:   { width: 70 },
  sheetCancelTxt: { ...type.body, color: colors.textSub },
  sheetTitle:     { ...type.heading, color: colors.text, flex: 1, textAlign: 'center' },
  sheetSaveTxt:   { ...type.body, fontWeight: '600', color: colors.accent },
  sheetBody:      { padding: 20, paddingBottom: 40 },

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

  pillRow:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill:      { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg },
  pillOn:    { backgroundColor: colors.accent, borderColor: colors.accent },
  pillTxt:   { ...type.body, fontWeight: '500', color: colors.textSub },
  pillTxtOn: { color: '#fff' },

  primaryBtn:    { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center' },
  primaryBtnTxt: { ...type.body, fontWeight: '600', color: '#fff', fontSize: 16 },
});
