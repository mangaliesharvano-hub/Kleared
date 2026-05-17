import { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
import { loadData, saveData } from '../store/storage';
import { generateId } from '../utils/id';
import { adjustBalance } from '../utils/balance';
import { colors } from '../theme';
import FormSheet, { fs } from './FormSheet';
import DateStepPicker from './DateStepPicker';

const CURRENCIES: Array<'MXN' | 'EUR'> = ['MXN', 'EUR'];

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
      <DateStepPicker date={date} onChange={setDate} maxDate={new Date()} />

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

