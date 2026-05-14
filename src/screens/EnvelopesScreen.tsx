import { useCallback, useState } from 'react';
import {
  View, Text, Animated, ScrollView, TouchableOpacity, Modal,
  TextInput, StyleSheet, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { useFocusEffect } from '@react-navigation/native';
import { loadData, saveData } from '../store/storage';
import { AppData, Envelope, Transaction, AppSettings } from '../types';
import { adjustBalance } from '../utils/balance';
import ProgressBar from '../components/ProgressBar';
import GlassCard from '../components/GlassCard';
import ScreenHeader from '../components/ScreenHeader';
import SwipeableRow from '../components/SwipeableRow';
import { formatEUR, formatMXN, toMXN } from '../utils/currency';
import { generateId } from '../utils/id';
import { colors, radius, shadow, type } from '../theme';
import { useScrollY } from '../context/ScrollContext';

// ─── Constants ────────────────────────────────────────────────────────────────
const CATEGORIES = [
  'Groceries', 'Dining', 'Transport', 'Fun', 'Health',
  'Shopping', 'Home', 'Personal', 'Education', 'Travel',
  'Kids', 'Gifts', 'Subscriptions', 'Other',
];

const PERIODS = [
  { key: 'daily',   label: 'Daily' },
  { key: 'weekly',  label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
] as const;

type Period = 'daily' | 'weekly' | 'monthly';

// ─── Helpers ─────────────────────────────────────────────────────────────────
function periodStart(period: Period): Date {
  const now = new Date();
  if (period === 'daily') return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'weekly') {
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(now.getFullYear(), now.getMonth(), diff);
  }
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function spentInPeriod(env: Envelope, rate: number): number {
  const start = periodStart(env.period ?? 'monthly');
  return env.transactions
    .filter((t) => new Date(t.date) >= start)
    .reduce((s, t) => s + (t.currency === 'MXN' ? t.amount / rate : t.amount), 0);
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}

function fmtDate(d: Date) {
  return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
}

// ─── Envelope Form (create / edit) ───────────────────────────────────────────
type EnvFormData = {
  name: string;
  category: string;
  budgetEUR: string;
  period: Period;
};

function EnvelopeForm({ initial, title, onSave, onClose, onDelete }: {
  initial?: Partial<EnvFormData>;
  title:    string;
  onSave:   (d: { name: string; category: string; budgetEUR: number; period: Period }) => void;
  onClose:  () => void;
  onDelete?: () => void;
}) {
  const [name,     setName]     = useState(initial?.name     ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [budget,   setBudget]   = useState(initial?.budgetEUR ?? '');
  const [period,   setPeriod]   = useState<Period>(initial?.period ?? 'monthly');

  function submit() {
    if (!name.trim()) { Alert.alert('Missing name', 'Please enter a name for this envelope.'); return; }
    const b = parseFloat(budget.replace(',', '.'));
    if (isNaN(b) || b <= 0) { Alert.alert('Invalid budget', 'Please enter a valid budget amount.'); return; }
    onSave({ name: name.trim(), category, budgetEUR: b, period });
  }

  function confirmDelete() {
    Alert.alert(
      'Delete Envelope',
      'This will permanently delete this envelope and all its transactions.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: onDelete },
      ],
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <View style={styles.formHeader}>
        <TouchableOpacity onPress={onClose}><Text style={styles.formCancel}>Cancel</Text></TouchableOpacity>
        <Text style={styles.formTitle}>{title}</Text>
        <TouchableOpacity onPress={submit}><Text style={styles.formSave}>Save</Text></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">

        {/* Name */}
        <Text style={styles.formLabel}>Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Family Groceries…"
          placeholderTextColor={colors.textMuted}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
        />

        {/* Category */}
        <Text style={styles.formLabel}>Category</Text>
        <View style={styles.pillRow}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.pill, category === c && styles.pillOn]}
              onPress={() => {
                const next = c === category ? '' : c;
                setCategory(next);
                if (!name.trim() && next) setName(next);
              }}
            >
              <Text style={[styles.pillTxt, category === c && styles.pillTxtOn]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Budget */}
        <Text style={styles.formLabel}>Budget (EUR)</Text>
        <View style={styles.budgetRow}>
          <Text style={styles.currSymbol}>€</Text>
          <TextInput
            style={styles.budgetInput}
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
            value={budget}
            onChangeText={setBudget}
          />
        </View>

        {/* Period */}
        <Text style={styles.formLabel}>Budget Period</Text>
        <View style={styles.pillRow}>
          {PERIODS.map((p) => (
            <TouchableOpacity
              key={p.key}
              style={[styles.pill, period === p.key && styles.pillOn]}
              onPress={() => setPeriod(p.key)}
            >
              <Text style={[styles.pillTxt, period === p.key && styles.pillTxtOn]}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={[styles.primaryBtn, { marginTop: 24 }]} onPress={submit}>
          <Text style={styles.primaryBtnTxt}>{title}</Text>
        </TouchableOpacity>

        {onDelete ? (
          <TouchableOpacity style={styles.deleteEnvBtn} onPress={confirmDelete}>
            <Text style={styles.deleteEnvTxt}>Delete Envelope</Text>
          </TouchableOpacity>
        ) : null}

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Envelope summary card (list view) ───────────────────────────────────────
function EnvelopeCard({ envelope, rate, onPress }: {
  envelope: Envelope; rate: number; onPress: () => void;
}) {
  const period      = envelope.period ?? 'monthly';
  const spent       = spentInPeriod(envelope, rate);
  const remaining   = envelope.budgetEUR - spent;
  const progress    = envelope.budgetEUR > 0 ? spent / envelope.budgetEUR : 0;
  const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? 'Monthly';

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.82} style={styles.cardWrap}>
      <BlurView intensity={40} tint="light" style={styles.cardBlur}>
        <View style={styles.cardInner}>

          <View style={styles.cardTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardName}>{envelope.name}</Text>
              {envelope.category ? (
                <Text style={styles.cardCat}>{envelope.category}</Text>
              ) : null}
            </View>
            <View style={styles.periodBadge}>
              <Text style={styles.periodBadgeTxt}>{periodLabel}</Text>
            </View>
          </View>

          <Text style={[styles.cardLeft, remaining < 0 && { color: colors.expense }]}>
            {remaining >= 0
              ? `${formatEUR(remaining)} left`
              : `${formatEUR(Math.abs(remaining))} over`}
          </Text>
          <ProgressBar progress={progress} />
          <View style={styles.cardRow}>
            <Text style={styles.cardSub}>{formatEUR(spent)} spent</Text>
            <Text style={styles.cardSub}>{formatMXN(toMXN(envelope.budgetEUR, rate))} budget</Text>
          </View>

        </View>
      </BlurView>
    </TouchableOpacity>
  );
}

// ─── Unified Add / Edit transaction form ─────────────────────────────────────
type FormData = {
  store:    string;
  amount:   string;
  currency: 'MXN' | 'EUR';
  account:  'Wise' | 'Cash';
  note:     string;
  date:     Date;
};

function TransactionForm({ initial, title, onSave, onClose }: {
  initial?: Partial<FormData>;
  title:    string;
  onSave:   (t: Omit<Transaction, 'id'>) => void;
  onClose:  () => void;
}) {
  const [store,    setStore]    = useState(initial?.store    ?? '');
  const [amount,   setAmount]   = useState(initial?.amount   ?? '');
  const [currency, setCurrency] = useState<'MXN' | 'EUR'>(initial?.currency ?? 'MXN');
  const [account,  setAccount]  = useState<'Wise' | 'Cash'>(initial?.account  ?? 'Wise');
  const [note,     setNote]     = useState(initial?.note     ?? '');
  const [date,     setDate]     = useState(initial?.date     ?? new Date());

  function submit() {
    if (!store.trim()) { Alert.alert('Missing merchant', 'Please enter a store or merchant name.'); return; }
    const n = parseFloat(amount.replace(',', '.'));
    if (isNaN(n) || n <= 0) { Alert.alert('Invalid amount', 'Please enter a valid amount.'); return; }
    onSave({ store: store.trim(), amount: n, currency, account, note: note.trim(), date: date.toISOString() });
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <View style={styles.formHeader}>
        <TouchableOpacity onPress={onClose}><Text style={styles.formCancel}>Cancel</Text></TouchableOpacity>
        <Text style={styles.formTitle}>{title}</Text>
        <TouchableOpacity onPress={submit}><Text style={styles.formSave}>Save</Text></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">

        {/* Date */}
        <Text style={styles.formLabel}>Date</Text>
        <View style={styles.dateRow}>
          <TouchableOpacity style={styles.dateArrow} onPress={() => setDate(addDays(date, -1))}>
            <Text style={styles.dateArrowTxt}>‹</Text>
          </TouchableOpacity>
          <View style={styles.dateDisplay}>
            <Text style={styles.dateTxt}>{fmtDate(date)}</Text>
          </View>
          <TouchableOpacity
            style={styles.dateArrow}
            onPress={() => setDate(addDays(date, 1))}
            disabled={date >= new Date()}
          >
            <Text style={[styles.dateArrowTxt, date >= new Date() && { opacity: 0.25 }]}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Store */}
        <Text style={styles.formLabel}>Store / Merchant</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Walmart, Oxxo…"
          placeholderTextColor={colors.textMuted}
          value={store}
          onChangeText={setStore}
          autoCapitalize="words"
        />

        {/* Account */}
        <Text style={styles.formLabel}>Account</Text>
        <View style={styles.pillRow}>
          {(['Wise', 'Cash'] as const).map((a) => (
            <TouchableOpacity key={a} style={[styles.pill, account === a && styles.pillOn]} onPress={() => setAccount(a)}>
              <Text style={[styles.pillTxt, account === a && styles.pillTxtOn]}>{a}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Amount + currency */}
        <Text style={styles.formLabel}>Amount</Text>
        <View style={styles.amountRow}>
          <View style={styles.amountWrap}>
            <Text style={styles.currSymbol}>{currency === 'MXN' ? 'MX$' : '€'}</Text>
            <TextInput
              style={styles.amountInput}
              placeholder="0.00"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
            />
          </View>
          <View style={styles.currToggle}>
            {(['MXN', 'EUR'] as const).map((c) => (
              <TouchableOpacity key={c} style={[styles.pill, currency === c && styles.pillOn]} onPress={() => setCurrency(c)}>
                <Text style={[styles.pillTxt, currency === c && styles.pillTxtOn]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Note */}
        <Text style={styles.formLabel}>Note <Text style={styles.optional}>(optional)</Text></Text>
        <TextInput
          style={[styles.input, styles.notesInput]}
          placeholder="Any extra details…"
          placeholderTextColor={colors.textMuted}
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
        />

        <TouchableOpacity style={styles.primaryBtn} onPress={submit}>
          <Text style={styles.primaryBtnTxt}>{title}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Transaction row (tap to edit, swipe-right to delete) ────────────────────
function TxRow({ tx, rate, onEdit, onDelete }: {
  tx: Transaction; rate: number; onEdit: () => void; onDelete: () => void;
}) {
  const primary   = tx.store || tx.note || '—';
  const secondary = tx.store && tx.note ? tx.note : undefined;
  const amtLabel  = tx.currency === 'MXN' ? formatMXN(tx.amount) : formatEUR(tx.amount);

  return (
    <SwipeableRow onDelete={onDelete}>
      <TouchableOpacity style={styles.txRow} onPress={onEdit} activeOpacity={0.75}>
        <View style={{ flex: 1 }}>
          <Text style={styles.txPrimary} numberOfLines={1}>{primary}</Text>
          <View style={styles.txMeta}>
            <Text style={styles.txDate}>
              {new Date(tx.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
            </Text>
            {tx.account ? (
              <View style={styles.txBadge}>
                <Text style={styles.txBadgeTxt}>{tx.account}</Text>
              </View>
            ) : null}
            {secondary ? <Text style={styles.txNote} numberOfLines={1}>{secondary}</Text> : null}
          </View>
        </View>
        <Text style={styles.txAmt}>{amtLabel}</Text>
      </TouchableOpacity>
    </SwipeableRow>
  );
}

// ─── Detail modal ─────────────────────────────────────────────────────────────
function DetailModal({ envelope, rate, visible, onClose, onAdd, onEdit, onDelete, onEditEnvelope, onDeleteEnvelope }: {
  envelope:          Envelope | null;
  rate:              number;
  visible:           boolean;
  onClose:           () => void;
  onAdd:             (t: Omit<Transaction, 'id'>) => void;
  onEdit:            (id: string, t: Omit<Transaction, 'id'>) => void;
  onDelete:          (id: string) => void;
  onEditEnvelope:    (d: { name: string; category: string; budgetEUR: number; period: Period }) => void;
  onDeleteEnvelope:  () => void;
}) {
  const insets = useSafeAreaInsets();
  const [showAdd,     setShowAdd]     = useState(false);
  const [editing,     setEditing]     = useState<Transaction | null>(null);
  const [showEnvForm, setShowEnvForm] = useState(false);

  if (!envelope) return null;

  const period      = envelope.period ?? 'monthly';
  const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? 'Monthly';
  const spent       = spentInPeriod(envelope, rate);
  const remaining   = envelope.budgetEUR - spent;
  const progress    = envelope.budgetEUR > 0 ? spent / envelope.budgetEUR : 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.detailBg, { paddingTop: insets.top }]}>
        <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>

          <ScreenHeader
            title={envelope.name}
            onBack={onClose}
            rightLabel="Edit"
            onRight={() => setShowEnvForm(true)}
          />

          {/* Summary card */}
          <GlassCard style={{ marginHorizontal: 20, marginBottom: 16 }}>
            <Text style={styles.periodSummaryLabel}>{periodLabel} budget</Text>
            <View style={styles.summaryRow}>
              {[
                { l: 'Spent',  v: formatEUR(spent),              c: colors.text },
                { l: 'Budget', v: formatEUR(envelope.budgetEUR),  c: colors.text },
                { l: 'Left',   v: formatEUR(remaining),           c: remaining >= 0 ? colors.income : colors.expense },
              ].map((x) => (
                <View key={x.l} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={styles.summaryLabel}>{x.l}</Text>
                  <Text style={[styles.summaryValue, { color: x.c }]}>{x.v}</Text>
                </View>
              ))}
            </View>
            <ProgressBar progress={progress} />
          </GlassCard>

          {/* Transaction list */}
          <ScrollView style={{ flex: 1, paddingHorizontal: 20 }} contentContainerStyle={{ paddingBottom: 120 }}>
            {envelope.transactions.length === 0
              ? <Text style={styles.empty}>No transactions yet — tap + Add to record one</Text>
              : [...envelope.transactions]
                  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                  .map((t) => (
                    <TxRow
                      key={t.id}
                      tx={t}
                      rate={rate}
                      onEdit={() => setEditing(t)}
                      onDelete={() => onDelete(t.id)}
                    />
                  ))}
          </ScrollView>

          {/* Add button */}
          <TouchableOpacity style={styles.fab} onPress={() => setShowAdd(true)}>
            <Text style={styles.fabText}>+ Add expense</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>

      {/* Add transaction sheet */}
      <Modal visible={showAdd} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAdd(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <TransactionForm
            title="Add expense"
            onClose={() => setShowAdd(false)}
            onSave={(t) => { onAdd(t); setShowAdd(false); }}
          />
        </SafeAreaView>
      </Modal>

      {/* Edit transaction sheet */}
      <Modal visible={!!editing} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditing(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          {editing && (
            <TransactionForm
              title="Edit expense"
              initial={{
                store:    editing.store    ?? '',
                amount:   editing.amount.toString(),
                currency: editing.currency,
                account:  editing.account  ?? 'Wise',
                note:     editing.note     ?? '',
                date:     new Date(editing.date),
              }}
              onClose={() => setEditing(null)}
              onSave={(t) => { onEdit(editing.id, t); setEditing(null); }}
            />
          )}
        </SafeAreaView>
      </Modal>

      {/* Edit envelope sheet */}
      <Modal visible={showEnvForm} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowEnvForm(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <EnvelopeForm
            title="Edit Envelope"
            initial={{
              name:      envelope.name,
              category:  envelope.category ?? '',
              budgetEUR: envelope.budgetEUR.toString(),
              period:    envelope.period ?? 'monthly',
            }}
            onClose={() => setShowEnvForm(false)}
            onSave={(d) => { onEditEnvelope(d); setShowEnvForm(false); }}
            onDelete={() => { setShowEnvForm(false); onDeleteEnvelope(); }}
          />
        </SafeAreaView>
      </Modal>
    </Modal>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function EnvelopesScreen() {
  const [data, setData]             = useState<AppData | null>(null);
  const [selected, setSelected]     = useState<Envelope | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  useFocusEffect(useCallback(() => { loadData().then(setData); }, []));

  async function updateData(envelopes: Envelope[], settings?: AppSettings) {
    if (!data) return;
    const updated = { ...data, envelopes, settings: settings ?? data.settings };
    setData(updated);
    await saveData(updated);
  }

  function refreshSelected(envelopes: Envelope[], id: string) {
    setSelected(envelopes.find((e) => e.id === id) ?? null);
  }

  async function handleAdd(envId: string, t: Omit<Transaction, 'id'>) {
    if (!data) return;
    const newTx = { ...t, id: generateId() };
    const envelopes = data.envelopes.map((e) =>
      e.id === envId ? { ...e, transactions: [...e.transactions, newTx] } : e,
    );
    await updateData(envelopes, adjustBalance(data.settings, newTx, 'add'));
    refreshSelected(envelopes, envId);
  }

  async function handleEdit(envId: string, txId: string, t: Omit<Transaction, 'id'>) {
    if (!data) return;
    const oldTx = data.envelopes.find(e => e.id === envId)?.transactions.find(x => x.id === txId);
    const newTx = { ...t, id: txId };
    const envelopes = data.envelopes.map((e) =>
      e.id === envId
        ? { ...e, transactions: e.transactions.map((x) => x.id === txId ? newTx : x) }
        : e,
    );
    let settings = data.settings;
    if (oldTx) settings = adjustBalance(settings, oldTx, 'remove');
    settings = adjustBalance(settings, newTx, 'add');
    await updateData(envelopes, settings);
    refreshSelected(envelopes, envId);
  }

  async function handleDeleteTx(envId: string, txId: string) {
    if (!data) return;
    const tx = data.envelopes.find(e => e.id === envId)?.transactions.find(t => t.id === txId);
    const envelopes = data.envelopes.map((e) =>
      e.id === envId ? { ...e, transactions: e.transactions.filter((t) => t.id !== txId) } : e,
    );
    const settings = tx ? adjustBalance(data.settings, tx, 'remove') : data.settings;
    await updateData(envelopes, settings);
    refreshSelected(envelopes, envId);
  }

  async function handleEditEnvelope(envId: string, d: { name: string; category: string; budgetEUR: number; period: Period }) {
    if (!data) return;
    const envelopes = data.envelopes.map((e) =>
      e.id === envId
        ? { ...e, name: d.name, category: d.category, budgetEUR: d.budgetEUR, period: d.period }
        : e,
    );
    await updateData(envelopes);
    refreshSelected(envelopes, envId);
  }

  async function handleDeleteEnvelope(envId: string) {
    if (!data) return;
    await updateData(data.envelopes.filter((e) => e.id !== envId));
    setSelected(null);
  }

  async function handleCreateEnvelope(d: { name: string; category: string; budgetEUR: number; period: Period }) {
    if (!data) return;
    const newEnv: Envelope = {
      id: generateId(),
      name: d.name,
      category: d.category || undefined,
      period: d.period,
      budgetEUR: d.budgetEUR,
      transactions: [],
    };
    await updateData([...data.envelopes, newEnv]);
    setShowCreate(false);
  }

  const scrollY = useScrollY();
  if (!data) return null;
  const { envelopes, settings } = data;
  const rate = settings.exchangeRate;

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
        <View style={styles.listHeader}>
          <Text style={styles.title}>Envelopes</Text>
          <TouchableOpacity style={styles.newBtn} onPress={() => setShowCreate(true)}>
            <Text style={styles.newBtnTxt}>+ New</Text>
          </TouchableOpacity>
        </View>

        {envelopes.length === 0 ? (
          <Text style={styles.emptyList}>No envelopes yet — tap + New to create one</Text>
        ) : envelopes.map((env) => (
          <EnvelopeCard key={env.id} envelope={env} rate={rate} onPress={() => setSelected(env)} />
        ))}
      </Animated.ScrollView>

      <DetailModal
        envelope={selected}
        rate={rate}
        visible={!!selected}
        onClose={() => setSelected(null)}
        onAdd={(t)          => selected && handleAdd(selected.id, t)}
        onEdit={(id, t)     => selected && handleEdit(selected.id, id, t)}
        onDelete={(id)      => selected && handleDeleteTx(selected.id, id)}
        onEditEnvelope={(d) => selected && handleEditEnvelope(selected.id, d)}
        onDeleteEnvelope={() => selected && handleDeleteEnvelope(selected.id)}
      />

      {/* Create envelope sheet */}
      <Modal visible={showCreate} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowCreate(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <EnvelopeForm
            title="New Envelope"
            onClose={() => setShowCreate(false)}
            onSave={handleCreateEnvelope}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll:    { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 130 },

  listHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  title:       { ...type.title, color: colors.text },
  newBtn:      { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 8 },
  newBtnTxt:   { ...type.body, fontWeight: '600', color: '#fff' },
  emptyList:   { ...type.body, color: colors.textMuted, textAlign: 'center', marginTop: 60, lineHeight: 24 },

  // Envelope card
  cardWrap:     { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder, marginBottom: 10, ...shadow.glass },
  cardBlur:     { width: '100%' },
  cardInner:    { backgroundColor: colors.glass, padding: 18 },
  cardTopRow:   { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  cardName:     { ...type.heading, color: colors.text },
  cardCat:      { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  cardRow:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  cardLeft:     { ...type.sub, color: colors.textSub },
  cardSub:      { ...type.sub, color: colors.textMuted, marginTop: 2, fontSize: 12 },
  periodBadge:  { backgroundColor: 'rgba(192,88,26,0.10)', borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 8 },
  periodBadgeTxt: { fontSize: 10, fontWeight: '600', color: colors.accent, letterSpacing: 0.4, textTransform: 'uppercase' },

  // Transaction form
  formHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  formTitle:  { ...type.heading, color: colors.text },
  formCancel: { ...type.body, color: colors.textSub },
  formSave:   { ...type.body, fontWeight: '600', color: colors.accent },
  formScroll: { padding: 20, paddingBottom: 60, gap: 4 },
  formLabel:  { ...type.label, color: colors.textSub, marginTop: 14, marginBottom: 6 },
  optional:   { ...type.label, color: colors.textMuted, textTransform: 'none' as const, letterSpacing: 0 },

  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    padding: 14, ...type.body, color: colors.text, backgroundColor: colors.inputBg,
  },
  notesInput: { minHeight: 80, textAlignVertical: 'top' },

  // Budget input (envelope form)
  budgetRow:   { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14 },
  budgetInput: { flex: 1, paddingVertical: 14, fontSize: 22, fontWeight: '500', color: colors.text },

  dateRow:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateArrow:    { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  dateArrowTxt: { fontSize: 22, color: colors.text, lineHeight: 28 },
  dateDisplay:  { flex: 1, backgroundColor: colors.inputBg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center' },
  dateTxt:      { ...type.body, color: colors.text, fontWeight: '500' },

  pillRow:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill:      { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg },
  pillOn:    { backgroundColor: colors.accent, borderColor: colors.accent },
  pillTxt:   { ...type.body, fontWeight: '500', color: colors.textSub },
  pillTxtOn: { color: '#fff' },

  amountRow:  { flexDirection: 'row', gap: 10, alignItems: 'center' },
  amountWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14 },
  currSymbol: { ...type.body, fontWeight: '600', color: colors.textSub, marginRight: 6 },
  amountInput:{ flex: 1, paddingVertical: 14, fontSize: 22, fontWeight: '500', color: colors.text },
  currToggle: { flexDirection: 'column', gap: 4 },

  primaryBtn:    { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 12 },
  primaryBtnTxt: { ...type.body, fontWeight: '600', color: '#fff', fontSize: 16 },

  deleteEnvBtn: { marginTop: 16, alignItems: 'center', paddingVertical: 14 },
  deleteEnvTxt: { ...type.body, color: colors.expense, fontWeight: '500' },

  // Transaction rows
  txRow:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider, gap: 10 },
  txPrimary:  { ...type.body, fontWeight: '500', color: colors.text },
  txMeta:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3, flexWrap: 'wrap' },
  txDate:     { fontSize: 12, color: colors.textMuted },
  txBadge:    { backgroundColor: 'rgba(192,88,26,0.10)', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  txBadgeTxt: { fontSize: 10, fontWeight: '600', color: colors.accent, letterSpacing: 0.3 },
  txNote:     { fontSize: 12, color: colors.textMuted, flexShrink: 1 },
  txAmt:      { ...type.body, fontWeight: '500', color: colors.text },

  // Detail modal
  detailBg:          { flex: 1, backgroundColor: colors.bg },
  periodSummaryLabel:{ ...type.label, color: colors.textMuted, textAlign: 'center', marginBottom: 10 },
  summaryRow:        { flexDirection: 'row', marginBottom: 4 },
  summaryLabel:      { ...type.label, color: colors.textMuted },
  summaryValue:      { ...type.heading, marginTop: 4 },
  empty:             { ...type.body, color: colors.textMuted, textAlign: 'center', marginTop: 60, lineHeight: 24 },
  fab:               { position: 'absolute', bottom: 36, right: 24, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 26, paddingVertical: 14, ...shadow.glass },
  fabText:           { ...type.body, fontWeight: '600', color: '#fff' },
});
