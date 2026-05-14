import { useState, useEffect } from 'react';
import {
  View, Text, Modal, TextInput, TouchableOpacity,
  ScrollView, StyleSheet, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadData, saveData } from '../store/storage';
import { generateId } from '../utils/id';
import { adjustBalance } from '../utils/balance';
import { formatEUR, formatMXN } from '../utils/currency';
import { colors, radius, shadow, type } from '../theme';

const ACCOUNTS: Array<'Wise' | 'Cash'> = ['Wise', 'Cash'];
const CURRENCIES: Array<'MXN' | 'EUR'>  = ['MXN', 'EUR'];

// ─── helpers ─────────────────────────────────────────────────────────────────

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}

// ─── Reusable pill selector ───────────────────────────────────────────────────

function PillSelector<T extends string>({
  options, value, onChange, label,
}: { options: T[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.pillRow}>
        {options.map((opt) => (
          <TouchableOpacity
            key={opt}
            style={[styles.pill, value === opt && styles.pillActive]}
            onPress={() => onChange(opt)}
          >
            <Text style={[styles.pillText, value === opt && styles.pillTextActive]}>{opt}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ─── Main modal ──────────────────────────────────────────────────────────────

interface Props {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export default function QuickAddModal({ visible, onClose, onSaved }: Props) {
  const [date,     setDate]     = useState(new Date());
  const [store,    setStore]    = useState('');
  const [account,  setAccount]  = useState<'Wise' | 'Cash'>('Wise');
  const [envId,    setEnvId]    = useState('env-1');
  const [amount,   setAmount]   = useState('');
  const [currency, setCurrency] = useState<'MXN' | 'EUR'>('MXN');
  const [notes,    setNotes]    = useState('');
  const [envelopes, setEnvelopes] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (visible) {
      loadData().then((d) => {
        setEnvelopes(d.envelopes.map((e) => ({ id: e.id, name: e.name })));
        if (d.envelopes.length) setEnvId(d.envelopes[0].id);
      });
      // Reset form each time modal opens
      setDate(new Date());
      setStore(''); setAmount(''); setNotes('');
      setAccount('Wise'); setCurrency('MXN');
    }
  }, [visible]);

  async function handleSave() {
    const parsed = parseFloat(amount.replace(',', '.'));
    if (!store.trim()) { Alert.alert('Missing store', 'Please enter a store or merchant name.'); return; }
    if (isNaN(parsed) || parsed <= 0) { Alert.alert('Invalid amount', 'Please enter a valid amount.'); return; }

    const data = await loadData();
    const tx = {
      id: generateId(),
      amount: parsed,
      currency,
      note:  notes.trim(),
      date:  date.toISOString(),
      store: store.trim(),
      account,
    };

    const updated = {
      ...data,
      settings: adjustBalance(data.settings, tx, 'add'),
      envelopes: data.envelopes.map((e) =>
        e.id === envId ? { ...e, transactions: [...e.transactions, tx] } : e
      ),
    };
    await saveData(updated);
    onSaved();
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.root}>
        <BlurView intensity={10} tint="light" style={StyleSheet.absoluteFill} />

        <SafeAreaView style={{ flex: 1 }}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>

            {/* Header */}
            <View style={styles.header}>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <Text style={styles.closeText}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.title}>Add Expense</Text>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.form}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Date */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Date</Text>
                <View style={styles.dateRow}>
                  <TouchableOpacity style={styles.dateArrow} onPress={() => setDate(addDays(date, -1))}>
                    <Text style={styles.dateArrowText}>‹</Text>
                  </TouchableOpacity>
                  <View style={styles.dateDisplay}>
                    <Text style={styles.dateText}>{formatDate(date)}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.dateArrow}
                    onPress={() => setDate(addDays(date, 1))}
                    disabled={date >= new Date()}
                  >
                    <Text style={[styles.dateArrowText, date >= new Date() && { opacity: 0.25 }]}>›</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Store */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Store / Merchant</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Walmart, Oxxo, Uber..."
                  placeholderTextColor={colors.textMuted}
                  value={store}
                  onChangeText={setStore}
                  autoCapitalize="words"
                />
              </View>

              {/* Account */}
              <PillSelector
                label="Account"
                options={ACCOUNTS}
                value={account}
                onChange={setAccount}
              />

              {/* Category */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Category</Text>
                <View style={styles.pillRow}>
                  {envelopes.map((e) => (
                    <TouchableOpacity
                      key={e.id}
                      style={[styles.pill, envId === e.id && styles.pillActive]}
                      onPress={() => setEnvId(e.id)}
                    >
                      <Text style={[styles.pillText, envId === e.id && styles.pillTextActive]}>
                        {e.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Amount */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Amount</Text>
                <View style={styles.amountRow}>
                  <View style={styles.amountWrap}>
                    <Text style={styles.currencySymbol}>{currency === 'MXN' ? 'MXN' : '€'}</Text>
                    <TextInput
                      style={styles.amountInput}
                      placeholder="0.00"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                      value={amount}
                      onChangeText={setAmount}
                    />
                  </View>
                  <View style={styles.currencyToggle}>
                    {CURRENCIES.map((c) => (
                      <TouchableOpacity
                        key={c}
                        style={[styles.currencyBtn, currency === c && styles.currencyBtnActive]}
                        onPress={() => setCurrency(c)}
                      >
                        <Text style={[styles.currencyBtnText, currency === c && styles.currencyBtnTextActive]}>
                          {c}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

              {/* Notes */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Notes  <Text style={styles.optional}>(optional)</Text></Text>
                <TextInput
                  style={[styles.input, styles.notesInput]}
                  placeholder="Any extra details..."
                  placeholderTextColor={colors.textMuted}
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  numberOfLines={3}
                />
              </View>

              {/* Save button */}
              <TouchableOpacity style={styles.primaryBtn} onPress={handleSave}>
                <Text style={styles.primaryBtnText}>Save Expense</Text>
              </TouchableOpacity>
            </ScrollView>

          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },

  header: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical:   14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  title:     { ...type.heading, color: colors.text },
  closeBtn:  { width: 70 },
  closeText: { ...type.body, color: colors.textSub },
  saveBtn:   { width: 70, alignItems: 'flex-end' },
  saveText:  { ...type.body, fontWeight: '600', color: colors.accent },

  form: { padding: 20, paddingBottom: 60, gap: 6 },

  field:      { marginBottom: 18 },
  fieldLabel: { ...type.label, color: colors.textSub, marginBottom: 8 },
  optional:   { ...type.label, color: colors.textMuted, textTransform: 'none' as const, letterSpacing: 0 },

  input: {
    borderWidth:  1,
    borderColor:  colors.border,
    borderRadius: radius.md,
    padding:      14,
    ...type.body,
    color:           colors.text,
    backgroundColor: colors.inputBg,
  },
  notesInput: { minHeight: 80, textAlignVertical: 'top' },

  // Date picker
  dateRow:        { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateArrow:      { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  dateArrowText:  { fontSize: 22, color: colors.text, lineHeight: 28 },
  dateDisplay:    { flex: 1, backgroundColor: colors.inputBg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center' },
  dateText:       { ...type.body, color: colors.text, fontWeight: '500' },

  // Pill selector
  pillRow:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill:            { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg },
  pillActive:      { backgroundColor: colors.accent, borderColor: colors.accent },
  pillText:        { ...type.body, fontWeight: '500', color: colors.textSub },
  pillTextActive:  { color: '#fff' },

  // Amount
  amountRow:       { flexDirection: 'row', gap: 10, alignItems: 'center' },
  amountWrap:      { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14 },
  currencySymbol:  { ...type.body, fontWeight: '600', color: colors.textSub, marginRight: 6 },
  amountInput:     { flex: 1, paddingVertical: 14, fontSize: 22, fontWeight: '500', color: colors.text },
  currencyToggle:  { flexDirection: 'column', gap: 4 },
  currencyBtn:     { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg },
  currencyBtnActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  currencyBtnText:   { fontSize: 11, fontWeight: '600', color: colors.textSub },
  currencyBtnTextActive: { color: '#fff' },

  // Primary save button
  primaryBtn:      { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  primaryBtnText:  { ...type.body, fontWeight: '600', color: '#fff', fontSize: 16 },
});
