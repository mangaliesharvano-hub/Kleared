import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
import FormSheet, { fs } from './FormSheet';
import DeleteLink from './DeleteLink';
import { loadData, saveData } from '../store/storage';
import { FixedExpense } from '../types';
import { generateId } from '../utils/id';
import { colors } from '../theme';

interface Props {
  visible:  boolean;
  onClose:  () => void;
  onSaved:  () => void;
  initial?: FixedExpense;
}

export default function BillFormSheet({ visible, onClose, onSaved, initial }: Props) {
  const isEdit = !!initial;

  const [name,      setName]      = useState('');
  const [amount,    setAmount]    = useState('');
  const [currency,  setCurrency]  = useState<'EUR' | 'MXN'>('EUR');
  const [account,   setAccount]   = useState('');
  const [accounts,  setAccounts]  = useState<string[]>([]);

  useEffect(() => {
    if (!visible) return;
    loadData().then(d => {
      const accs = (d.settings.accounts ?? []).map(a => a.name);
      setAccounts(accs);
      if (!initial && accs.length > 0) setAccount(accs[0]);
    });
    setName(initial?.name ?? '');
    setAmount(initial ? String(initial.amountEUR) : '');
    setCurrency(initial?.currency ?? 'EUR');
    setAccount(initial?.account ?? '');
  }, [visible, initial?.id]);

  async function handleSave() {
    if (!name.trim()) { Alert.alert('Missing name', 'Please enter a name.'); return; }
    const n = parseFloat(amount.replace(',', '.'));
    if (isNaN(n) || n <= 0) { Alert.alert('Invalid amount', 'Please enter a valid amount.'); return; }
    if (!account.trim()) { Alert.alert('Missing account', 'Please select an account.'); return; }

    const appData = await loadData();
    const item: FixedExpense = {
      id:        isEdit ? initial!.id : generateId(),
      name:      name.trim(),
      amountEUR: n,
      currency,
      account:   account.trim(),
    };

    // Remove from both arrays (covers currency changes on edit)
    if (isEdit) {
      appData.fixedExpensesEUR = appData.fixedExpensesEUR.filter(e => e.id !== initial!.id);
      appData.fixedExpensesMXN = appData.fixedExpensesMXN.filter(e => e.id !== initial!.id);
    }

    if (currency === 'EUR') {
      appData.fixedExpensesEUR.push(item);
    } else {
      appData.fixedExpensesMXN.push(item);
    }

    await saveData(appData);
    onClose();
    onSaved();
  }

  async function handleDelete() {
    if (!initial) return;
    Alert.alert(
      'Delete Fixed Cost',
      `Remove "${initial.name}" permanently?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const appData = await loadData();
            appData.fixedExpensesEUR = appData.fixedExpensesEUR.filter(e => e.id !== initial.id);
            appData.fixedExpensesMXN = appData.fixedExpensesMXN.filter(e => e.id !== initial.id);
            await saveData(appData);
            onClose();
            onSaved();
          },
        },
      ],
    );
  }

  return (
    <FormSheet visible={visible} onClose={onClose} title={isEdit ? 'Edit Fixed Cost' : 'New Fixed Cost'}>
      <Text style={fs.label}>Name</Text>
      <TextInput
        style={fs.input}
        placeholder="e.g. Rent, Netflix, Gym…"
        placeholderTextColor={colors.textMuted}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
      />

      <Text style={fs.label}>Amount</Text>
      <View style={fs.amountRow}>
        <View style={fs.amountWrap}>
          <Text style={fs.currSymbol}>{currency === 'MXN' ? 'MX$' : '€'}</Text>
          <TextInput
            style={fs.amountInput}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            value={amount}
            onChangeText={setAmount}
            selectTextOnFocus
            returnKeyType="done"
          />
        </View>
        <View style={fs.currToggle}>
          {(['EUR', 'MXN'] as const).map(c => (
            <TouchableOpacity key={c} style={[fs.pill, currency === c && fs.pillOn]} onPress={() => setCurrency(c)}>
              <Text style={[fs.pillTxt, currency === c && fs.pillTxtOn]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {accounts.length > 0 && (
        <>
          <Text style={fs.label}>Account</Text>
          <View style={fs.pillRow}>
            {accounts.map(a => (
              <TouchableOpacity key={a} style={[fs.pill, account === a && fs.pillOn]} onPress={() => setAccount(a)}>
                <Text style={[fs.pillTxt, account === a && fs.pillTxtOn]}>{a}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <TouchableOpacity style={fs.primaryBtn} onPress={handleSave}>
        <Text style={fs.primaryBtnTxt}>{isEdit ? 'Save Changes' : 'Add Fixed Cost'}</Text>
      </TouchableOpacity>

      {isEdit && <DeleteLink label="Delete Fixed Cost" onPress={handleDelete} />}
    </FormSheet>
  );
}
