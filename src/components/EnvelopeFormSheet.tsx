import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
import FormSheet, { fs } from './FormSheet';
import { loadData, saveData } from '../store/storage';
import { Envelope } from '../types';
import { generateId } from '../utils/id';
import { colors, fonts } from '../theme';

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

interface Props {
  visible:   boolean;
  onClose:   () => void;
  onSaved:   () => void;
  initial?:  Envelope;
}

export default function EnvelopeFormSheet({ visible, onClose, onSaved, initial }: Props) {
  const isEdit = !!initial;

  const [name,        setName]       = useState(initial?.name     ?? '');
  const [category,    setCategory]   = useState(initial?.category ?? '');
  const [budget,      setBudget]     = useState(initial ? String(initial.budgetEUR) : '');
  const [budgetCcy,   setBudgetCcy]  = useState<'EUR' | 'MXN'>('EUR');
  const [period,      setPeriod]     = useState<Period>(initial?.period ?? 'monthly');

  useEffect(() => {
    if (visible) {
      setName(initial?.name ?? '');
      setCategory(initial?.category ?? '');
      setBudget(initial ? String(initial.budgetEUR) : '');
      setBudgetCcy('EUR');
      setPeriod(initial?.period ?? 'monthly');
    }
  }, [visible, initial?.id]);

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Missing name', 'Please enter a name for this budget.');
      return;
    }
    const raw = parseFloat(budget.replace(',', '.'));
    if (isNaN(raw) || raw <= 0) {
      Alert.alert('Invalid budget', 'Please enter a valid budget amount.');
      return;
    }
    const appData = await loadData();
    const rate    = appData.settings.exchangeRate;
    const b       = budgetCcy === 'MXN' ? raw / rate : raw;

    if (isEdit && initial) {
      appData.envelopes = appData.envelopes.map(e =>
        e.id === initial.id
          ? { ...e, name: name.trim(), category, budgetEUR: b, period }
          : e,
      );
    } else {
      appData.envelopes.push({
        id: generateId(),
        name: name.trim(),
        category,
        budgetEUR: b,
        period,
        transactions: [],
      });
    }
    await saveData(appData);
    onClose();
    onSaved();
  }

  async function handleDelete() {
    if (!initial) return;
    Alert.alert(
      'Delete Budget',
      'This will permanently delete this budget and all its transactions.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const appData = await loadData();
            appData.envelopes = appData.envelopes.filter(e => e.id !== initial.id);
            await saveData(appData);
            onClose();
            onSaved();
          },
        },
      ],
    );
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={isEdit ? 'Edit Budget' : 'New Budget'}
    >
      <Text style={fs.label}>Name</Text>
      <TextInput
        style={fs.input}
        placeholder="e.g. Family Groceries…"
        placeholderTextColor={colors.textMuted}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
      />

      <Text style={fs.label}>Category</Text>
      <View style={fs.pillRow}>
        {CATEGORIES.map(c => (
          <TouchableOpacity
            key={c}
            style={[fs.pill, category === c && fs.pillOn]}
            onPress={() => {
              const next = c === category ? '' : c;
              setCategory(next);
              if (!name.trim() && next) setName(next);
            }}
          >
            <Text style={[fs.pillTxt, category === c && fs.pillTxtOn]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={fs.label}>Budget</Text>
      <View style={fs.amountRow}>
        <View style={fs.amountWrap}>
          <Text style={fs.currSymbol}>{budgetCcy === 'MXN' ? 'MX$' : '€'}</Text>
          <TextInput
            style={fs.amountInput}
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
            value={budget}
            onChangeText={setBudget}
            selectTextOnFocus
          />
        </View>
        <View style={fs.currToggle}>
          {(['EUR', 'MXN'] as const).map((c) => (
            <TouchableOpacity key={c} style={[fs.pill, budgetCcy === c && fs.pillOn]} onPress={() => setBudgetCcy(c)}>
              <Text style={[fs.pillTxt, budgetCcy === c && fs.pillTxtOn]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <Text style={fs.label}>Budget Period</Text>
      <View style={fs.pillRow}>
        {PERIODS.map(p => (
          <TouchableOpacity
            key={p.key}
            style={[fs.pill, period === p.key && fs.pillOn]}
            onPress={() => setPeriod(p.key)}
          >
            <Text style={[fs.pillTxt, period === p.key && fs.pillTxtOn]}>{p.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={fs.primaryBtn} onPress={handleSave}>
        <Text style={fs.primaryBtnTxt}>{isEdit ? 'Edit Budget' : 'Create Budget'}</Text>
      </TouchableOpacity>

      {isEdit ? (
        <TouchableOpacity
          style={{ alignItems: 'center', paddingVertical: 16, marginTop: 4 }}
          onPress={handleDelete}
        >
          <Text style={{ fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.expense }}>Delete Budget</Text>
        </TouchableOpacity>
      ) : null}
    </FormSheet>
  );
}
