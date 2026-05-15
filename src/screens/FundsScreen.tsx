import { Fragment, useCallback, useState } from 'react';
import {
  View, Text, Animated, TouchableOpacity, TextInput,
  StyleSheet, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { useFocusEffect } from '@react-navigation/native';
import FormSheet, { fs } from '../components/FormSheet';
import { loadData, saveData } from '../store/storage';
import { AppData, FixedExpense, SavingsPot } from '../types';
import { formatEUR, formatMXN, toMXN } from '../utils/currency';
import { generateId } from '../utils/id';
import { colors, fonts, radius, shadow, type } from '../theme';
import { useScrollY } from '../context/ScrollContext';

// ─── Constants ────────────────────────────────────────────────────────────────
const PRESET_ACCOUNTS = ['ASN', 'ABN', 'ING', 'Wise', 'Cash'];
const PRESET_BANKS    = ['ABN', 'ING', 'ASN', 'Wise', 'SaxoBank', 'Cash'];

// ─── Bill form ────────────────────────────────────────────────────────────────
type BillFormData = { name: string; amountEUR: number; currency: 'EUR' | 'MXN'; account: string };

function BillForm({ initial, title, visible, onClose, onSave, onDelete }: {
  initial?:  Partial<BillFormData>;
  title:     string;
  visible:   boolean;
  onClose:   () => void;
  onSave:    (d: BillFormData) => void;
  onDelete?: () => void;
}) {
  const initAcc    = initial?.account ?? '';
  const initPreset = PRESET_ACCOUNTS.includes(initAcc) ? initAcc : (initAcc ? 'Other' : '');

  const [name,       setName]       = useState(initial?.name ?? '');
  const [amount,     setAmount]     = useState(initial?.amountEUR?.toString() ?? '');
  const [currency,   setCurrency]   = useState<'EUR' | 'MXN'>(initial?.currency ?? 'EUR');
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

  return (
    <FormSheet visible={visible} onClose={onClose} title={title}>
      <Text style={fs.label}>Name</Text>
      <TextInput
        style={fs.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Netflix, Rent…"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="words"
      />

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
            selectionColor={colors.accent}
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

      <Text style={fs.label}>Account</Text>
      <View style={fs.pillRow}>
        {[...PRESET_ACCOUNTS, 'Other'].map((a) => (
          <TouchableOpacity key={a} style={[fs.pill, account === a && fs.pillOn]} onPress={() => setAccount(a)}>
            <Text style={[fs.pillTxt, account === a && fs.pillTxtOn]}>{a}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {account === 'Other' && (
        <TextInput
          style={[fs.input, { marginTop: 10 }]}
          value={customAcct}
          onChangeText={setCustomAcct}
          placeholder="Enter account name"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="words"
        />
      )}

      <TouchableOpacity style={fs.primaryBtn} onPress={submit}>
        <Text style={fs.primaryBtnTxt}>{title}</Text>
      </TouchableOpacity>

      {onDelete ? (
        <TouchableOpacity
          style={{ alignItems: 'center', paddingVertical: 16, marginTop: 4 }}
          onPress={() => Alert.alert('Delete Bill', 'This will permanently delete this bill.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: onDelete },
          ])}
        >
          <Text style={{ color: colors.expense, fontSize: 15, fontFamily: fonts.medium }}>Delete Bill</Text>
        </TouchableOpacity>
      ) : null}
    </FormSheet>
  );
}

// ─── Investment / savings pot form ────────────────────────────────────────────
type PotFormData = { name: string; amountEUR: number; currency: 'EUR' | 'MXN'; type: 'investment' | 'savings'; destination: string };

function PotForm({ initial, title, visible, onClose, onSave, onDelete }: {
  initial?:  Partial<PotFormData>;
  title:     string;
  visible:   boolean;
  onClose:   () => void;
  onSave:    (d: PotFormData) => void;
  onDelete?: () => void;
}) {
  const initDest   = initial?.destination ?? '';
  const initPreset = PRESET_BANKS.includes(initDest) ? initDest : (initDest ? 'Other' : '');

  const [name,       setName]       = useState(initial?.name ?? '');
  const [amount,     setAmount]     = useState(initial?.amountEUR?.toString() ?? '');
  const [currency,   setCurrency]   = useState<'EUR' | 'MXN'>(initial?.currency ?? 'EUR');
  const [potType,    setPotType]    = useState<'investment' | 'savings'>(initial?.type ?? 'savings');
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
    <FormSheet visible={visible} onClose={onClose} title={title}>
      <Text style={fs.label}>Name</Text>
      <TextInput
        style={fs.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Emergency Fund"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="words"
      />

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
            selectionColor={colors.accent}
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

      <Text style={fs.label}>Type</Text>
      <View style={fs.pillRow}>
        {([
          { key: 'savings',    label: 'Savings Pot' },
          { key: 'investment', label: 'Investment'  },
        ] as const).map(({ key, label }) => (
          <TouchableOpacity key={key} style={[fs.pill, potType === key && fs.pillOn]} onPress={() => setPotType(key)}>
            <Text style={[fs.pillTxt, potType === key && fs.pillTxtOn]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={fs.label}>Bank / Account</Text>
      <View style={fs.pillRow}>
        {[...PRESET_BANKS, 'Other'].map((b) => (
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
          placeholder="Enter bank or account name"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="words"
        />
      )}

      <TouchableOpacity style={fs.primaryBtn} onPress={submit}>
        <Text style={fs.primaryBtnTxt}>{title}</Text>
      </TouchableOpacity>

      {onDelete ? (
        <TouchableOpacity
          style={{ alignItems: 'center', paddingVertical: 16, marginTop: 4 }}
          onPress={() => Alert.alert('Delete', 'This will permanently delete this entry.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: onDelete },
          ])}
        >
          <Text style={{ color: colors.expense, fontSize: 15, fontFamily: fonts.medium }}>Delete Pot</Text>
        </TouchableOpacity>
      ) : null}
    </FormSheet>
  );
}

// ─── Section bubble ───────────────────────────────────────────────────────────
function SectionBubble({ title, totalLabel, totalEUR, totalMXN, onAdd }: {
  title: string; totalLabel: string; totalEUR: string; totalMXN: string; onAdd: () => void;
}) {
  return (
    <View style={styles.bubble}>
      <View style={styles.bubbleHdr}>
        <Text style={styles.bubbleTitle}>{title}</Text>
        <TouchableOpacity style={styles.addChip} onPress={onAdd} activeOpacity={0.8}>
          <Text style={styles.addChipTxt}>+ Add</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.bubbleTotalLabel}>{totalLabel}</Text>
      <Text style={styles.bubbleTotalEUR}>{totalEUR}</Text>
      <Text style={styles.bubbleTotalMXN}>{totalMXN}</Text>
    </View>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function FundsScreen() {
  const [data,         setData]        = useState<AppData | null>(null);
  const [addingBill,   setAddingBill]  = useState(false);
  const [editingBill,  setEditingBill] = useState<FixedExpense | null>(null);
  const [addingPot,    setAddingPot]   = useState(false);
  const [editingPot,   setEditingPot]  = useState<SavingsPot | null>(null);
  const scrollY = useScrollY();

  useFocusEffect(useCallback(() => { loadData().then(setData); }, []));

  async function persist(updated: AppData) {
    setData(updated);
    await saveData(updated);
  }

  // ── Bills CRUD ──────────────────────────────────────────────────────────────
  function removeBill(id: string, d: AppData): AppData {
    return {
      ...d,
      fixedExpensesEUR: d.fixedExpensesEUR.filter((e) => e.id !== id),
      fixedExpensesMXN: d.fixedExpensesMXN.filter((e) => e.id !== id),
    };
  }

  async function handleAddBill(form: BillFormData) {
    if (!data) return;
    const item: FixedExpense = { id: generateId(), ...form };
    const updated = form.currency === 'EUR'
      ? { ...data, fixedExpensesEUR: [...data.fixedExpensesEUR, item] }
      : { ...data, fixedExpensesMXN: [...data.fixedExpensesMXN, item] };
    await persist(updated);
    setAddingBill(false);
  }

  async function handleEditBill(form: BillFormData) {
    if (!data || !editingBill) return;
    const item: FixedExpense = { ...editingBill, ...form };
    const base    = removeBill(editingBill.id, data);
    const updated = form.currency === 'EUR'
      ? { ...base, fixedExpensesEUR: [...base.fixedExpensesEUR, item] }
      : { ...base, fixedExpensesMXN: [...base.fixedExpensesMXN, item] };
    await persist(updated);
    setEditingBill(null);
  }

  async function handleDeleteBill(id: string) {
    if (!data) return;
    await persist(removeBill(id, data));
  }

  // ── Pots CRUD ───────────────────────────────────────────────────────────────
  async function handleAddPot(form: PotFormData) {
    if (!data) return;
    await persist({ ...data, savingsPots: [...data.savingsPots, { id: generateId(), ...form }] });
    setAddingPot(false);
  }

  async function handleEditPot(form: PotFormData) {
    if (!data || !editingPot) return;
    await persist({ ...data, savingsPots: data.savingsPots.map((p) => p.id === editingPot.id ? { ...p, ...form } : p) });
    setEditingPot(null);
  }

  async function handleDeletePot(id: string) {
    if (!data) return;
    await persist({ ...data, savingsPots: data.savingsPots.filter((p) => p.id !== id) });
  }

  if (!data) return null;

  const { fixedExpensesEUR, fixedExpensesMXN, savingsPots, settings } = data;
  const rate = settings.exchangeRate;

  const billsEUR   = fixedExpensesEUR.reduce((s, e) => s + e.amountEUR, 0);
  const billsMXN   = fixedExpensesMXN.reduce((s, e) => s + e.amountEUR, 0);
  const billsTotal = billsEUR + billsMXN / rate;

  const potsTotal  = savingsPots.reduce((s, p) => s + p.amountEUR, 0);
  const allBills   = [...fixedExpensesEUR, ...fixedExpensesMXN];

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
        <Text style={styles.title}>Funds</Text>

        {/* ── Bills bubble + list ── */}
        <SectionBubble
          title="Bills"
          totalLabel="Grand Total"
          totalEUR={formatEUR(billsTotal)}
          totalMXN={formatMXN(toMXN(billsTotal, rate))}
          onAdd={() => setAddingBill(true)}
        />
        <View style={styles.listCard}>
          <BlurView intensity={40} tint="light" style={styles.cardBlur}>
            <View style={styles.cardInner}>
              {allBills.length === 0
                ? <Text style={styles.empty}>No bills yet — tap Add above</Text>
                : allBills.map((item) => (
                    <TouchableOpacity key={item.id} style={styles.row} onPress={() => setEditingBill(item)} activeOpacity={0.75}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowName}>{item.name}</Text>
                        <Text style={styles.rowSub}>{item.account} · {item.currency}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.rowAmt}>
                          {item.currency === 'EUR' ? formatEUR(item.amountEUR) : formatMXN(item.amountEUR)}
                        </Text>
                        <Text style={styles.rowAmtSub}>
                          {item.currency === 'EUR' ? formatMXN(toMXN(item.amountEUR, rate)) : formatEUR(item.amountEUR / rate)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
            </View>
          </BlurView>
        </View>

        {/* ── Investments & Savings bubble + list ── */}
        <SectionBubble
          title="Investments & Savings"
          totalLabel="Total Allocated"
          totalEUR={formatEUR(potsTotal)}
          totalMXN={formatMXN(toMXN(potsTotal, rate))}
          onAdd={() => setAddingPot(true)}
        />
        <View style={styles.listCard}>
          <BlurView intensity={40} tint="light" style={styles.cardBlur}>
            <View style={styles.cardInner}>
              {savingsPots.length === 0
                ? <Text style={styles.empty}>No pots yet — tap Add above</Text>
                : savingsPots.map((pot) => (
                    <TouchableOpacity key={pot.id} style={styles.row} onPress={() => setEditingPot(pot)} activeOpacity={0.75}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowName}>{pot.name}</Text>
                        <Text style={styles.rowSub}>{pot.destination} · {pot.type === 'investment' ? 'Investment' : 'Savings'}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.rowAmt}>{formatEUR(pot.amountEUR)}</Text>
                        <Text style={styles.rowAmtSub}>{formatMXN(toMXN(pot.amountEUR, rate))}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
            </View>
          </BlurView>
        </View>

      </Animated.ScrollView>

      {/* ── Forms ── */}
      <BillForm title="Add Bill"  visible={addingBill}   onClose={() => setAddingBill(false)}  onSave={handleAddBill} />
      <BillForm title="Edit Bill" visible={!!editingBill} onClose={() => setEditingBill(null)}
        key={editingBill?.id ?? 'eb'}
        initial={editingBill ?? undefined}
        onSave={handleEditBill}
        onDelete={editingBill ? () => { handleDeleteBill(editingBill.id); setEditingBill(null); } : undefined}
      />
      <PotForm title="Add Pot"  visible={addingPot}   onClose={() => setAddingPot(false)}  onSave={handleAddPot} />
      <PotForm title="Edit Pot" visible={!!editingPot} onClose={() => setEditingPot(null)}
        key={editingPot?.id ?? 'ep'}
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
  title:     { ...type.title, color: colors.text, marginBottom: 20 },

  bubble: {
    backgroundColor: '#47201C',
    borderRadius:    radius.xl,
    padding:         20,
    marginBottom:    10,
    shadowColor:     '#47201C',
    shadowOffset:    { width: 0, height: 4 },
    shadowOpacity:   0.20,
    shadowRadius:    14,
    elevation:       5,
  },
  bubbleHdr:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  bubbleTitle:      { fontSize: 18, fontFamily: fonts.bold, color: '#fff', letterSpacing: -0.2 },
  addChip:          { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
  addChipTxt:       { fontSize: 13, fontFamily: fonts.semiBold, color: '#fff' },
  bubbleTotalLabel: { fontSize: 11, color: 'rgba(255,255,255,0.55)', fontFamily: fonts.semiBold, textTransform: 'uppercase', letterSpacing: 0.5 },
  bubbleTotalEUR:   { fontSize: 28, fontFamily: fonts.regular, color: '#fff', letterSpacing: -0.5, marginTop: 4 },
  bubbleTotalMXN:   { fontSize: 13, color: 'rgba(255,255,255,0.55)', marginTop: 2 },

  listCard:  { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder, marginBottom: 24, ...shadow.glass },
  cardBlur:  { width: '100%' },
  cardInner: { backgroundColor: colors.glass, paddingHorizontal: 16 },

  row:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowName:  { ...type.body, color: colors.text },
  rowSub:   { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  rowAmt:   { ...type.body, fontFamily: fonts.medium, color: colors.text },
  rowAmtSub:{ fontSize: 12, color: colors.textMuted, marginTop: 2 },
  empty:    { ...type.sub, color: colors.textMuted, paddingVertical: 16, textAlign: 'center' },
});
