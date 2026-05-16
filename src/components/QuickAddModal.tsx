import { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { loadData, saveData } from '../store/storage';
import { generateId } from '../utils/id';
import { adjustBalance } from '../utils/balance';
import { colors, fonts } from '../theme';
import FormSheet, { fs } from './FormSheet';

const CURRENCIES: Array<'MXN' | 'EUR'> = ['MXN', 'EUR'];

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}

interface Props {
  visible:  boolean;
  onClose:  () => void;
  onSaved:  () => void;
}

export default function QuickAddModal({ visible, onClose, onSaved }: Props) {
  const [date,        setDate]        = useState(new Date());
  const [store,       setStore]       = useState('');
  const [accountName, setAccountName] = useState('');
  const [envId,       setEnvId]       = useState('');
  const [amount,      setAmount]      = useState('');
  const [currency,    setCurrency]    = useState<'MXN' | 'EUR'>('MXN');
  const [notes,       setNotes]       = useState('');
  const [accounts,    setAccounts]    = useState<{ name: string; currency: 'EUR' | 'MXN' }[]>([]);
  const [envelopes,   setEnvelopes]   = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (!visible) return;
    loadData().then((d) => {
      const accs = d.settings.accounts ?? [];
      setAccounts(accs.map(a => ({ name: a.name, currency: a.currency })));
      if (accs.length > 0) {
        setAccountName(accs[0].name);
        setCurrency(accs[0].currency);
      }
      setEnvelopes(d.envelopes.map((e) => ({ id: e.id, name: e.name })));
      if (d.envelopes.length) setEnvId(d.envelopes[0].id);
    });
    setDate(new Date());
    setStore(''); setAmount(''); setNotes('');
  }, [visible]);

  function selectAccount(name: string) {
    setAccountName(name);
    const acc = accounts.find(a => a.name === name);
    if (acc) setCurrency(acc.currency);
  }

  async function handleSave() {
    const parsed = parseFloat(amount.replace(',', '.'));
    if (!store.trim())                { Alert.alert('Missing store',  'Please enter a store or merchant name.'); return; }
    if (isNaN(parsed) || parsed <= 0) { Alert.alert('Invalid amount', 'Please enter a valid amount.');          return; }

    const data = await loadData();
    const tx = {
      id: generateId(), amount: parsed, currency,
      note: notes.trim(), date: date.toISOString(), store: store.trim(), account: accountName,
    };
    const updated = {
      ...data,
      settings:  adjustBalance(data.settings, tx, 'add'),
      envelopes: data.envelopes.map((e) =>
        e.id === envId ? { ...e, transactions: [...e.transactions, tx] } : e,
      ),
    };
    await saveData(updated);
    onSaved();
    onClose();
  }

  return (
    <FormSheet visible={visible} onClose={onClose} title="Add Expense">

      <Text style={fs.label}>Date</Text>
      <View style={styles.dateRow}>
        <TouchableOpacity style={styles.dateArrow} onPress={() => setDate(addDays(date, -1))}>
          <Text style={styles.dateArrowTxt}>‹</Text>
        </TouchableOpacity>
        <View style={styles.dateDisplay}>
          <Text style={styles.dateTxt}>{formatDate(date)}</Text>
        </View>
        <TouchableOpacity style={styles.dateArrow} onPress={() => setDate(addDays(date, 1))} disabled={date >= new Date()}>
          <Text style={[styles.dateArrowTxt, date >= new Date() && { opacity: 0.25 }]}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={fs.label}>Store / Merchant</Text>
      <TextInput
        style={fs.input}
        placeholder="e.g. Walmart, Oxxo, Uber…"
        placeholderTextColor={colors.textMuted}
        value={store} onChangeText={setStore} autoCapitalize="words"
      />

      {accounts.length > 0 && (
        <>
          <Text style={fs.label}>Account</Text>
          <View style={fs.pillRow}>
            {accounts.map((a) => (
              <TouchableOpacity key={a.name} style={[fs.pill, accountName === a.name && fs.pillOn]} onPress={() => selectAccount(a.name)}>
                <Text style={[fs.pillTxt, accountName === a.name && fs.pillTxtOn]}>{a.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Text style={fs.label}>Category</Text>
      <View style={fs.pillRow}>
        {envelopes.map((e) => (
          <TouchableOpacity key={e.id} style={[fs.pill, envId === e.id && fs.pillOn]} onPress={() => setEnvId(e.id)}>
            <Text style={[fs.pillTxt, envId === e.id && fs.pillTxtOn]}>{e.name}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={fs.label}>Amount</Text>
      <View style={fs.amountRow}>
        <View style={fs.amountWrap}>
          <Text style={fs.currSymbol}>{currency === 'MXN' ? 'MX$' : '€'}</Text>
          <TextInput
            style={fs.amountInput} placeholder="0.00" placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad" value={amount} onChangeText={setAmount}
          />
        </View>
        <View style={fs.currToggle}>
          {CURRENCIES.map((c) => (
            <TouchableOpacity key={c} style={[fs.pill, currency === c && fs.pillOn]} onPress={() => setCurrency(c)}>
              <Text style={[fs.pillTxt, currency === c && fs.pillTxtOn]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <Text style={fs.label}>Notes  <Text style={fs.optional}>(optional)</Text></Text>
      <TextInput
        style={[fs.input, fs.notesInput]} placeholder="Any extra details…"
        placeholderTextColor={colors.textMuted} value={notes} onChangeText={setNotes}
        multiline numberOfLines={3}
      />

      <TouchableOpacity style={fs.primaryBtn} onPress={handleSave}>
        <Text style={fs.primaryBtnTxt}>Save Expense</Text>
      </TouchableOpacity>

    </FormSheet>
  );
}

const styles = StyleSheet.create({
  dateRow:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateArrow:    { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  dateArrowTxt: { fontSize: 22, color: colors.text, lineHeight: 28 },
  dateDisplay:  { flex: 1, backgroundColor: colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center' },
  dateTxt:      { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.text },
});
