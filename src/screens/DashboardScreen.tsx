import { useCallback, useState } from 'react';
import { View, Text, Animated, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { useFocusEffect } from '@react-navigation/native';
import { SlideModal }  from '../components/SlideScreen';
import SettingsScreen  from './SettingsScreen';
import { loadData } from '../store/storage';
import { AppData } from '../types';
import SummaryCard from '../components/SummaryCard';
import { formatEUR, formatMXN, toMXN } from '../utils/currency';
import { colors, radius, shadow, type } from '../theme';
import { useScrollY } from '../context/ScrollContext';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function DashboardScreen() {
  const [data, setData]           = useState<AppData | null>(null);
  const [showSettings, setSettings] = useState(false);
  const scrollY = useScrollY();

  useFocusEffect(useCallback(() => { loadData().then(setData); }, []));
  if (!data) return null;

  const { settings, income, fixedExpensesEUR, fixedExpensesMXN, envelopes, savingsPots } = data;
  const rate = settings.exchangeRate;

  const totalIncome  = income.reduce((s, i) => s + i.amountEUR, 0);
  const totalFixed   = [...fixedExpensesEUR, ...fixedExpensesMXN].reduce((s, e) => s + e.amountEUR, 0);
  const totalBudget  = envelopes.reduce((s, e) => s + e.budgetEUR, 0);
  const totalSpent   = envelopes.reduce((s, e) =>
    s + e.transactions.reduce((ts, t) => ts + (t.currency === 'MXN' ? t.amount / rate : t.amount), 0), 0);
  const totalSavings = savingsPots.reduce((s, p) => s + p.amountEUR, 0);
  const buffer       = totalIncome - totalFixed - totalBudget - totalSavings;

  const monthLabel = new Date(settings.currentMonth + '-01')
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const initials     = getInitials(settings.ownerName ?? 'SM');
  const avatarColor  = settings.avatarColor ?? colors.accent;
  const displayName  = settings.displayName ?? 'Mangalie Family';

  return (
    <>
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

        {/* ── Header row ── */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.month}>{monthLabel}</Text>
          </View>

          <TouchableOpacity
            style={[styles.avatar, { backgroundColor: avatarColor }]}
            onPress={() => setSettings(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.avatarText}>{initials}</Text>
          </TouchableOpacity>
        </View>

        {/* ── Income hero ── */}
        <View style={styles.heroWrap}>
          <BlurView intensity={35} tint="light" style={styles.heroBlur}>
            <View style={styles.heroInner}>
              <Text style={styles.heroLabel}>Monthly Income</Text>
              <Text style={styles.heroAmount}>{formatEUR(totalIncome)}</Text>
              <Text style={styles.heroMxn}>{formatMXN(toMXN(totalIncome, rate))}</Text>
              <View style={styles.ratePill}>
                <Text style={styles.rateText}>EUR / MXN  {rate.toFixed(2)}</Text>
              </View>
            </View>
          </BlurView>
        </View>

        {/* ── Buffer ── */}
        <View style={styles.bufferWrap}>
          <BlurView intensity={45} tint="light" style={styles.bufferBlur}>
            <View style={styles.bufferInner}>
              <View>
                <Text style={styles.bufferLabel}>Buffer</Text>
                <Text style={styles.bufferMxn}>{formatMXN(toMXN(buffer, rate))}</Text>
              </View>
              <Text style={[styles.bufferAmount, { color: buffer >= 0 ? colors.income : colors.expense }]}>
                {buffer >= 0 ? '+' : ''}{formatEUR(buffer)}
              </Text>
            </View>
          </BlurView>
        </View>

        {/* ── Breakdown ── */}
        <Text style={styles.sectionLabel}>Breakdown</Text>
        <SummaryCard label="Fixed Expenses" eur={formatEUR(totalFixed)} mxn={formatMXN(toMXN(totalFixed, rate))} />
        <SummaryCard
          label="Envelopes"
          eur={`${formatEUR(totalSpent)} / ${formatEUR(totalBudget)}`}
          mxn={`${formatMXN(toMXN(totalSpent, rate))} spent`}
        />
        <SummaryCard label="Savings & Investments" eur={formatEUR(totalSavings)} mxn={formatMXN(toMXN(totalSavings, rate))} />

      </Animated.ScrollView>
    </SafeAreaView>

    <SlideModal visible={showSettings} onHide={() => setSettings(false)}>
      <SettingsScreen onClose={() => setSettings(false)} />
    </SlideModal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll:    { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 130 },

  headerRow: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    alignItems:     'flex-start',
    marginBottom:   24,
  },
  name:  { ...type.title, color: colors.text, marginBottom: 2 },
  month: { ...type.sub,   color: colors.textSub },

  avatar: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  avatarText: { fontSize: 14, fontWeight: '700', color: '#fff', letterSpacing: 0.5 },

  heroWrap: {
    borderRadius: radius.xl, overflow: 'hidden',
    borderWidth: 1.5, borderColor: colors.glassBorder,
    marginBottom: 12, ...shadow.glass,
  },
  heroBlur:   { width: '100%' },
  heroInner:  { backgroundColor: colors.glass, padding: 24 },
  heroLabel:  { ...type.label, color: colors.textSub },
  heroAmount: { ...type.hero,  color: colors.text, marginTop: 8 },
  heroMxn:    { ...type.sub,   color: colors.textMuted, marginTop: 4 },
  ratePill: {
    alignSelf: 'flex-start', marginTop: 16,
    backgroundColor: 'rgba(44,18,6,0.07)',
    borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5,
    borderWidth: 1, borderColor: 'rgba(44,18,6,0.10)',
  },
  rateText: { fontSize: 12, color: colors.textSub, fontWeight: '500' },

  bufferWrap: {
    borderRadius: radius.lg, overflow: 'hidden',
    borderWidth: 1.5, borderColor: colors.glassBorder,
    marginBottom: 28, ...shadow.glass,
  },
  bufferBlur:  { width: '100%' },
  bufferInner: {
    backgroundColor: colors.glass, padding: 18,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  bufferLabel:  { ...type.label,  color: colors.textSub },
  bufferMxn:    { ...type.sub,    color: colors.textMuted, marginTop: 3 },
  bufferAmount: { fontSize: 26,   fontWeight: '400', letterSpacing: -0.5 },

  sectionLabel: { ...type.label, color: colors.textSub, marginBottom: 12 },
});
