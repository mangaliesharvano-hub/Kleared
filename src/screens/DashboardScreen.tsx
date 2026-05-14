import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, Animated, ScrollView, TouchableOpacity,
  StyleSheet, Modal, SectionList, Dimensions, TextInput,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { useFocusEffect } from '@react-navigation/native';
import { SlideModal } from '../components/SlideScreen';
import SettingsScreen from './SettingsScreen';
import ScreenHeader from '../components/ScreenHeader';
import ProgressBar from '../components/ProgressBar';
import { loadData, saveData } from '../store/storage';
import { AppData, AppSettings, SavingsPot, Transaction } from '../types';
import { formatEUR, formatMXN, toMXN } from '../utils/currency';
import { colors, radius, shadow, type } from '../theme';
import { useScrollY } from '../context/ScrollContext';

// ─── Constants ────────────────────────────────────────────────────────────────
const { width: W } = Dimensions.get('window');
const CARD_W   = W - 56;
const CARD_H   = 200;
const CARD_GAP = 12;
const SNAP     = CARD_W + CARD_GAP;

type Tab      = 'overview' | 'budget';
type CardItem = { kind: 'wise' } | { kind: 'cash' } | { kind: 'pot'; pot: SavingsPot };
type RichTx   = Transaction & { envName: string };

const CARD_TYPES = ['Daily', 'Personal', 'Business', 'Cash', 'Savings', 'Other'] as const;

// ─── Card gradients ───────────────────────────────────────────────────────────
const GRADIENTS = {
  wise:       ['#7A2804', '#A83C0E', '#C85E20'] as const,
  cash:       ['#0F4D2A', '#186B3C', '#228952'] as const,
  investment: ['#172E7A', '#2448B0', '#3664D8'] as const,
  savings:    ['#0C4846', '#156866', '#1E9290'] as const,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const MERC_COLORS = ['#E8906A', '#6A8AE8', '#6AE8A8', '#E8D06A', '#C06AE8', '#E86A8A'];
function merchantColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return MERC_COLORS[Math.abs(h) % MERC_COLORS.length];
}

function buildSections(txs: RichTx[]): { title: string; data: RichTx[] }[] {
  const sorted = [...txs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const map = new Map<string, RichTx[]>();
  for (const t of sorted) {
    const key = new Date(t.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(t);
  }
  return Array.from(map.entries()).map(([title, data]) => ({ title, data }));
}

function periodStartOf(period: 'daily' | 'weekly' | 'monthly'): Date {
  const n = new Date();
  if (period === 'daily') return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  if (period === 'weekly') {
    const d = n.getDay();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate() - d + (d === 0 ? -6 : 1));
  }
  return new Date(n.getFullYear(), n.getMonth(), 1);
}

function thisMonthStart(): Date {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), 1);
}

// ─── Merchant avatar ──────────────────────────────────────────────────────────
function MerchantAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const letter = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <View style={[styles.mavWrap, { width: size, height: size, borderRadius: size / 2, backgroundColor: merchantColor(name) }]}>
      <Text style={[styles.mavLetter, { fontSize: size * 0.4 }]}>{letter}</Text>
    </View>
  );
}

// ─── Transaction row (Wise style) ─────────────────────────────────────────────
function TxRow({ tx, rate }: { tx: RichTx; rate: number }) {
  const merchant = tx.store || tx.note || '—';
  const day      = new Date(tx.date).toLocaleDateString('en-US', { weekday: 'long' });
  const amtLabel = tx.currency === 'MXN' ? formatMXN(tx.amount) : formatEUR(tx.amount);
  const eurAmt   = tx.currency === 'MXN' ? tx.amount / rate : tx.amount;
  return (
    <View style={styles.txRow}>
      <MerchantAvatar name={merchant} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={styles.txMerchant} numberOfLines={1}>{merchant}</Text>
        <Text style={styles.txMeta}>{tx.envName} · {day}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.txAmt}>{amtLabel}</Text>
        {tx.currency === 'MXN' ? <Text style={styles.txAmtSub}>{formatEUR(eurAmt)}</Text> : null}
      </View>
    </View>
  );
}

// ─── Account card — full gradient, original design, no subtitle or hint ───────
function AccountCardView({ card, settings, rate, monthlySpent }: {
  card:         CardItem;
  settings:     AppData['settings'];
  rate:         number;
  monthlySpent: number;
}) {
  const [showMXN, setShowMXN] = useState(false);

  let logoChar = '', cardTitle = '', badgeLabel = '';
  let primaryAmt = 0, primaryCcy = 'EUR', monthlyBudget = 0;
  let gradient: readonly [string, string, string] = GRADIENTS.wise;

  if (card.kind === 'wise') {
    logoChar      = 'W';
    cardTitle     = settings.wiseName ?? 'Wise';
    badgeLabel    = settings.wiseType ?? 'Daily';
    primaryAmt    = settings.wiseBalanceEUR ?? 0;
    primaryCcy    = 'EUR';
    gradient      = GRADIENTS.wise;
    monthlyBudget = settings.wiseMonthlyEUR ?? 0;
  } else if (card.kind === 'cash') {
    logoChar      = '$';
    cardTitle     = settings.cashName ?? 'Cash';
    badgeLabel    = settings.cashType ?? 'Cash';
    primaryAmt    = settings.cashBalanceMXN ?? 0;
    primaryCcy    = 'MXN';
    gradient      = GRADIENTS.cash;
    monthlyBudget = settings.cashMonthlyMXN ?? 0;
  } else {
    const pot  = card.pot;
    logoChar   = pot.name.trim()[0]?.toUpperCase() ?? 'S';
    cardTitle  = pot.name;
    badgeLabel = pot.type === 'investment' ? 'Investment' : 'Savings';
    primaryAmt = pot.amountEUR;
    primaryCcy = 'EUR';
    gradient   = pot.type === 'investment' ? GRADIENTS.investment : GRADIENTS.savings;
  }

  const balStr = primaryCcy === 'EUR'
    ? (showMXN ? formatMXN(toMXN(primaryAmt, rate)) : formatEUR(primaryAmt))
    : (showMXN ? formatEUR(primaryAmt / rate)        : formatMXN(primaryAmt));
  const subStr = primaryCcy === 'EUR'
    ? (showMXN ? formatEUR(primaryAmt)               : formatMXN(toMXN(primaryAmt, rate)))
    : (showMXN ? formatMXN(primaryAmt)               : formatEUR(primaryAmt / rate));

  const budgetProgress = monthlyBudget > 0 ? Math.min(1, monthlySpent / monthlyBudget) : -1;
  const monthlyStr     = primaryCcy === 'EUR'
    ? `${formatEUR(monthlySpent)} / ${formatEUR(monthlyBudget)}`
    : `${formatMXN(monthlySpent)} / ${formatMXN(monthlyBudget)}`;

  return (
    <View style={[styles.card, { width: CARD_W }]}>
      {/* Full-height gradient background */}
      <LinearGradient colors={gradient} start={{ x: 0.08, y: 0 }} end={{ x: 0.92, y: 1 }} style={StyleSheet.absoluteFill} />

      {/* Glass-sheen arcs */}
      <Svg width={CARD_W} height={Math.round(CARD_H * 0.56)} style={{ position: 'absolute', top: 0 }} pointerEvents="none">
        <Path d={`M${-CARD_W * 0.05},0 Q${CARD_W / 2},${CARD_H * 0.52} ${CARD_W * 1.05},0 Z`} fill="rgba(255,255,255,0.09)" />
        <Path d={`M0,1 Q${CARD_W / 2},${CARD_H * 0.18} ${CARD_W},1`} fill="none" stroke="rgba(255,255,255,0.26)" strokeWidth={1.2} />
      </Svg>

      <View style={styles.cardInner}>
        {/* Name (left) + logo circle (right) */}
        <View style={styles.cardTopRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>{cardTitle}</Text>
          <View style={styles.cardLogo}>
            <Text style={styles.cardLogoChar}>{logoChar}</Text>
          </View>
        </View>

        {/* Account type badge */}
        <View style={styles.cardBadge}>
          <Text style={styles.cardBadgeTxt}>{badgeLabel.toUpperCase()}</Text>
        </View>

        {/* Monthly budget bar */}
        {budgetProgress >= 0 ? (
          <View style={{ marginTop: 8 }}>
            <View style={styles.cardBudgetBar}>
              <View style={[styles.cardBudgetFill, {
                width: `${Math.round(budgetProgress * 100)}%` as `${number}%`,
                backgroundColor: budgetProgress >= 1 ? 'rgba(255,100,60,0.9)' : 'rgba(255,255,255,0.80)',
              }]} />
            </View>
            <Text style={styles.cardBudgetLbl}>{monthlyStr} this month</Text>
          </View>
        ) : null}

        <View style={{ flex: 1 }} />

        {/* Balance — tap to silently toggle EUR ↔ MXN, no label */}
        <TouchableOpacity onPress={() => setShowMXN(v => !v)} activeOpacity={0.85}>
          <Text style={styles.cardBalance}>{balStr}</Text>
          <Text style={styles.cardBalanceSub}>{subStr}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Per-card manage sheet (matches Add Expense form style) ───────────────────
function ManageCardSheet({ visible, onClose, card, settings, onSave }: {
  visible:  boolean;
  onClose:  () => void;
  card:     CardItem | null;
  settings: AppData['settings'];
  onSave:   (updates: Partial<AppSettings>) => void;
}) {
  const [name,       setName]      = useState('');
  const [cardType,   setCardType]  = useState('Daily');
  const [balance,    setBalance]   = useState('0.00');
  const [balCcy,     setBalCcy]    = useState<'EUR' | 'MXN'>('EUR');
  const [monthly,    setMonthly]   = useState('');
  const [budgetCcy,  setBudgetCcy] = useState<'EUR' | 'MXN'>('EUR');

  useEffect(() => {
    if (!visible || !card) return;
    if (card.kind === 'wise') {
      setName(settings.wiseName ?? 'Wise');
      setCardType(settings.wiseType ?? 'Daily');
      setBalance((settings.wiseBalanceEUR ?? 0).toFixed(2));
      setBalCcy('EUR');
      setMonthly(settings.wiseMonthlyEUR ? String(settings.wiseMonthlyEUR) : '');
      setBudgetCcy('EUR');
    } else if (card.kind === 'cash') {
      setName(settings.cashName ?? 'Cash');
      setCardType(settings.cashType ?? 'Cash');
      setBalance((settings.cashBalanceMXN ?? 0).toFixed(2));
      setBalCcy('MXN');
      setMonthly(settings.cashMonthlyMXN ? String(settings.cashMonthlyMXN) : '');
      setBudgetCcy('MXN');
    }
  }, [visible, card?.kind]);

  function save() {
    if (!card || card.kind === 'pot') { onClose(); return; }
    const rate   = settings.exchangeRate;
    const balNum = parseFloat(balance.replace(',', '.')) || 0;
    const monNum = parseFloat(monthly.replace(',', '.')) || 0;

    if (card.kind === 'wise') {
      const balEUR = balCcy === 'MXN' ? balNum / rate : balNum;
      const monEUR = monNum > 0 ? (budgetCcy === 'MXN' ? monNum / rate : monNum) : undefined;
      onSave({ wiseName: name.trim() || 'Wise', wiseType: cardType, wiseBalanceEUR: balEUR, wiseMonthlyEUR: monEUR });
    } else {
      const balMXN = balCcy === 'EUR' ? balNum * rate : balNum;
      const monMXN = monNum > 0 ? (budgetCcy === 'EUR' ? monNum * rate : monNum) : undefined;
      onSave({ cashName: name.trim() || 'Cash', cashType: cardType, cashBalanceMXN: balMXN, cashMonthlyMXN: monMXN });
    }
    onClose();
  }

  if (!card) return null;

  const isPot      = card.kind === 'pot';
  const sheetTitle = isPot ? card.pot.name
    : card.kind === 'wise' ? (settings.wiseName ?? 'Wise')
    : (settings.cashName ?? 'Cash');

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        {isPot ? (
          <>
            <ScreenHeader title={sheetTitle} onBack={onClose} />
            <View style={{ padding: 20 }}>
              <Text style={styles.formLabel}>Type</Text>
              <Text style={{ ...type.heading, color: colors.text, marginBottom: 16 }}>
                {card.pot.type === 'investment' ? 'Investment' : 'Savings pot'}
              </Text>
              <Text style={styles.formLabel}>Allocated amount</Text>
              <Text style={{ fontSize: 28, fontWeight: '300', color: colors.text }}>
                {formatEUR(card.pot.amountEUR)}
              </Text>
              <Text style={[styles.emptyMsg, { marginTop: 28 }]}>
                Manage this savings pot from the Savings tab.
              </Text>
            </View>
          </>
        ) : (
          <>
            <ScreenHeader
              title={`Edit ${sheetTitle}`}
              onBack={onClose}
              rightLabel="Save"
              onRight={save}
            />
            <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">

              <Text style={styles.formLabel}>Account Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Wise, My Cash…"
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />

              <Text style={styles.formLabel}>Account Type</Text>
              <View style={styles.pillRow}>
                {CARD_TYPES.map(t => (
                  <TouchableOpacity key={t} style={[styles.pill, cardType === t && styles.pillOn]} onPress={() => setCardType(t)}>
                    <Text style={[styles.pillTxt, cardType === t && styles.pillTxtOn]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.formLabel}>Current Balance</Text>
              <View style={styles.amountRow}>
                <View style={styles.amountWrap}>
                  <Text style={styles.currSymbol}>{balCcy === 'MXN' ? 'MX$' : '€'}</Text>
                  <TextInput
                    style={styles.amountInput}
                    placeholder="0.00"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    value={balance}
                    onChangeText={setBalance}
                    selectTextOnFocus
                  />
                </View>
                <View style={styles.currToggle}>
                  {(['EUR', 'MXN'] as const).map(c => (
                    <TouchableOpacity key={c} style={[styles.pill, balCcy === c && styles.pillOn]} onPress={() => setBalCcy(c)}>
                      <Text style={[styles.pillTxt, balCcy === c && styles.pillTxtOn]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <Text style={styles.formLabel}>
                Monthly Budget <Text style={styles.optional}>(optional)</Text>
              </Text>
              <View style={styles.amountRow}>
                <View style={styles.amountWrap}>
                  <Text style={styles.currSymbol}>{budgetCcy === 'MXN' ? 'MX$' : '€'}</Text>
                  <TextInput
                    style={styles.amountInput}
                    placeholder="No limit"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    value={monthly}
                    onChangeText={setMonthly}
                  />
                </View>
                <View style={styles.currToggle}>
                  {(['EUR', 'MXN'] as const).map(c => (
                    <TouchableOpacity key={c} style={[styles.pill, budgetCcy === c && styles.pillOn]} onPress={() => setBudgetCcy(c)}>
                      <Text style={[styles.pillTxt, budgetCcy === c && styles.pillTxtOn]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <TouchableOpacity style={[styles.primaryBtn, { marginTop: 24 }]} onPress={save}>
                <Text style={styles.primaryBtnTxt}>Save Changes</Text>
              </TouchableOpacity>

            </ScrollView>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

// ─── All Transactions modal ───────────────────────────────────────────────────
function AllTransactionsModal({ visible, onClose, title, txs, rate }: {
  visible: boolean; onClose: () => void; title: string; txs: RichTx[]; rate: number;
}) {
  const insets   = useSafeAreaInsets();
  const sections = buildSections(txs);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.modalBg, { paddingTop: insets.top }]}>
        <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
          <ScreenHeader title={title} onBack={onClose} />
          {txs.length === 0 ? (
            <Text style={styles.emptyMsg}>No transactions yet</Text>
          ) : (
            <SectionList
              sections={sections}
              keyExtractor={item => item.id}
              stickySectionHeadersEnabled={false}
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
              renderSectionHeader={({ section }) => <Text style={styles.sectionDateHdr}>{section.title}</Text>}
              renderItem={({ item }) => <TxRow tx={item} rate={rate} />}
            />
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

// ─── Add savings pot sheet ────────────────────────────────────────────────────
function AddPotSheet({ visible, onClose, pots, pinnedIds, onToggle }: {
  visible: boolean; onClose: () => void; pots: SavingsPot[]; pinnedIds: string[]; onToggle: (id: string) => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScreenHeader title="Add Account" onBack={onClose} />
        <ScrollView contentContainerStyle={{ padding: 20, gap: 10 }}>
          {pots.length === 0 ? (
            <Text style={styles.emptyMsg}>No savings pots yet — create one in the Savings tab first.</Text>
          ) : pots.map(pot => {
            const on = pinnedIds.includes(pot.id);
            return (
              <TouchableOpacity key={pot.id} style={[styles.potRow, on && styles.potRowOn]} onPress={() => onToggle(pot.id)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.potName}>{pot.name}</Text>
                  <Text style={styles.potSub}>{formatEUR(pot.amountEUR)} · {pot.type === 'investment' ? 'Investment' : 'Savings'}</Text>
                </View>
                <Text style={[styles.potCheck, on && styles.potCheckOn]}>{on ? '✓' : '○'}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function DashboardScreen() {
  const [data, setData]               = useState<AppData | null>(null);
  const [tab, setTab]                 = useState<Tab>('overview');
  const [activeCardIdx, setActive]    = useState(0);
  const [showSettings, setSettings]   = useState(false);
  const [showAllTx, setShowAllTx]     = useState(false);
  const [showAddPot, setShowAddPot]   = useState(false);
  const [showManage, setShowManage]   = useState(false);

  const scrollY = useScrollY();
  useFocusEffect(useCallback(() => { loadData().then(setData); }, []));
  if (!data) return null;

  const { settings, envelopes, savingsPots } = data;
  const rate = settings.exchangeRate;

  const pinnedIds  = settings.dashboardPots ?? [];
  const pinnedPots = pinnedIds.map(id => savingsPots.find(p => p.id === id)).filter(Boolean) as SavingsPot[];
  const cards: CardItem[] = [{ kind: 'wise' }, { kind: 'cash' }, ...pinnedPots.map(pot => ({ kind: 'pot' as const, pot }))];
  const safeIdx = Math.min(activeCardIdx, cards.length - 1);
  const curCard = cards[safeIdx];
  const curTitle = curCard.kind === 'pot' ? curCard.pot.name
    : curCard.kind === 'wise' ? (settings.wiseName ?? 'Wise') : (settings.cashName ?? 'Cash');

  const allTx: RichTx[] = envelopes
    .flatMap(env => env.transactions.map(t => ({ ...t, envName: env.name })))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const filteredTx: RichTx[] = curCard.kind === 'wise' ? allTx.filter(t => t.account === 'Wise')
    : curCard.kind === 'cash' ? allTx.filter(t => t.account === 'Cash') : [];

  // Monthly spent per account (for card budget bars)
  const monthStart       = thisMonthStart();
  const wiseMonthlySpent = allTx
    .filter(t => t.account === 'Wise' && new Date(t.date) >= monthStart)
    .reduce((s, t) => s + (t.currency === 'MXN' ? t.amount / rate : t.amount), 0);
  const cashMonthlySpent = allTx
    .filter(t => t.account === 'Cash' && new Date(t.date) >= monthStart)
    .reduce((s, t) => s + (t.currency === 'EUR' ? t.amount * rate : t.amount), 0);

  function getMonthlySpent(card: CardItem): number {
    if (card.kind === 'wise') return wiseMonthlySpent;
    if (card.kind === 'cash') return cashMonthlySpent;
    return 0;
  }

  async function updateSettings(s: typeof settings) {
    const next = { ...data!, settings: s };
    setData(next);
    await saveData(next);
  }

  async function handleTogglePot(id: string) {
    const cur = settings.dashboardPots ?? [];
    await updateSettings({ ...settings, dashboardPots: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] });
  }

  async function handleManageSave(updates: Partial<AppSettings>) {
    await updateSettings({ ...settings, ...updates });
  }

  const initials    = getInitials(settings.ownerName ?? 'SM');
  const avatarColor = settings.avatarColor ?? colors.accent;
  const displayName = settings.displayName ?? 'Mangalie Family';
  const monthLabel  = new Date(settings.currentMonth + '-01')
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <>
      <SafeAreaView style={styles.container}>
        <Animated.ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
          scrollEventThrottle={16}
        >
          {/* ── Header ── */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.name}>{displayName}</Text>
              <Text style={styles.month}>{monthLabel}</Text>
            </View>
            <TouchableOpacity style={[styles.avatarBtn, { backgroundColor: avatarColor }]}
              onPress={() => setSettings(true)} activeOpacity={0.8}>
              <Text style={styles.avatarTxt}>{initials}</Text>
            </TouchableOpacity>
          </View>

          {/* ── Tab pills ── */}
          <View style={styles.tabRow}>
            {(['overview', 'budget'] as const).map(t => (
              <TouchableOpacity key={t} style={[styles.tabPill, tab === t && styles.tabPillOn]} onPress={() => setTab(t)}>
                <Text style={[styles.tabPillTxt, tab === t && styles.tabPillTxtOn]}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {tab === 'overview' ? (
            <>
              {/* ── Card carousel ── */}
              <View style={{ marginHorizontal: -20 }}>
                <ScrollView
                  horizontal
                  snapToInterval={SNAP}
                  decelerationRate="fast"
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingLeft: 20, paddingRight: 8, paddingTop: 4, paddingBottom: 4 }}
                  onMomentumScrollEnd={e => setActive(Math.round(e.nativeEvent.contentOffset.x / SNAP))}
                >
                  {cards.map((card, i) => (
                    <View key={i} style={{ marginRight: CARD_GAP }}>
                      <AccountCardView card={card} settings={settings} rate={rate} monthlySpent={getMonthlySpent(card)} />
                    </View>
                  ))}
                </ScrollView>

                {/* Dot indicators */}
                <View style={styles.dotsRow}>
                  {cards.map((_, i) => (
                    <View key={i} style={[styles.dot, i === safeIdx && styles.dotActive]} />
                  ))}
                </View>
              </View>

              {/* ── Action row ── */}
              <View style={styles.actRow}>
                {/* Add account */}
                <TouchableOpacity style={styles.actBtn} onPress={() => setShowAddPot(true)}>
                  <View style={styles.actIcon}><Text style={styles.actIconTxt}>+</Text></View>
                  <Text style={styles.actLabel}>Add account</Text>
                </TouchableOpacity>

                {/* Manage — opens edit sheet for current card */}
                <TouchableOpacity style={styles.actBtn} onPress={() => setShowManage(true)}>
                  <View style={styles.actIcon}><Text style={styles.actIconDots}>···</Text></View>
                  <Text style={styles.actLabel}>Manage</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.divider} />

              {/* ── Recent transactions ── */}
              <View style={styles.sectionHdr}>
                <Text style={styles.sectionTitle}>Recent transactions</Text>
                {filteredTx.length > 3 ? (
                  <TouchableOpacity onPress={() => setShowAllTx(true)}>
                    <Text style={styles.seeAll}>See all ›</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {filteredTx.length === 0 ? (
                <Text style={styles.emptyMsg}>No {curTitle} transactions yet</Text>
              ) : (
                <>
                  {filteredTx.slice(0, 3).map(tx => <TxRow key={tx.id} tx={tx} rate={rate} />)}
                  {filteredTx.length > 3 ? (
                    <TouchableOpacity style={styles.seeAllBtn} onPress={() => setShowAllTx(true)}>
                      <Text style={styles.seeAllBtnTxt}>See all {filteredTx.length} transactions ›</Text>
                    </TouchableOpacity>
                  ) : null}
                </>
              )}
            </>
          ) : (
            <>
              {/* ── Budget tab ── */}
              <Text style={styles.budgetHdr}>Budget overview</Text>
              {envelopes.length === 0 ? (
                <Text style={styles.emptyMsg}>No envelopes yet — go to the Envelopes tab to create one</Text>
              ) : envelopes.map(env => {
                const period = env.period ?? 'monthly';
                const start  = periodStartOf(period);
                const spent  = env.transactions
                  .filter(t => new Date(t.date) >= start)
                  .reduce((s, t) => s + (t.currency === 'MXN' ? t.amount / rate : t.amount), 0);
                const remaining = env.budgetEUR - spent;
                const progress  = env.budgetEUR > 0 ? spent / env.budgetEUR : 0;
                const pLabel    = period === 'daily' ? 'Daily' : period === 'weekly' ? 'Weekly' : 'Monthly';
                return (
                  <View key={env.id} style={styles.envCard}>
                    <BlurView intensity={40} tint="light" style={styles.envCardBlur}>
                      <View style={styles.envCardInner}>
                        <View style={styles.envHdr}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.envName}>{env.name}</Text>
                            {env.category ? <Text style={styles.envCat}>{env.category}</Text> : null}
                          </View>
                          <View style={styles.envPeriodBadge}><Text style={styles.envPeriodTxt}>{pLabel}</Text></View>
                        </View>
                        <Text style={[styles.envLeft, remaining < 0 && { color: colors.expense }]}>
                          {remaining >= 0 ? `${formatEUR(remaining)} left` : `${formatEUR(Math.abs(remaining))} over`}
                        </Text>
                        <ProgressBar progress={progress} />
                        <View style={styles.envFooter}>
                          <Text style={styles.envSub}>{formatEUR(spent)} spent</Text>
                          <Text style={styles.envSub}>{formatEUR(env.budgetEUR)} budget</Text>
                        </View>
                      </View>
                    </BlurView>
                  </View>
                );
              })}
            </>
          )}
        </Animated.ScrollView>
      </SafeAreaView>

      <SlideModal visible={showSettings} onHide={() => setSettings(false)}>
        <SettingsScreen onClose={() => setSettings(false)} />
      </SlideModal>

      <AllTransactionsModal
        visible={showAllTx} onClose={() => setShowAllTx(false)}
        title={`${curTitle} transactions`} txs={filteredTx} rate={rate}
      />

      <AddPotSheet
        visible={showAddPot} onClose={() => setShowAddPot(false)}
        pots={savingsPots} pinnedIds={pinnedIds} onToggle={handleTogglePot}
      />

      {/* Manage: opens edit for currently active card */}
      <ManageCardSheet
        visible={showManage}
        onClose={() => setShowManage(false)}
        card={showManage ? curCard : null}
        settings={settings}
        onSave={handleManageSave}
      />
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll:    { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 130 },

  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  name:      { ...type.title, color: colors.text, marginBottom: 2 },
  month:     { ...type.sub, color: colors.textSub },
  avatarBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 4 },
  avatarTxt: { fontSize: 14, fontWeight: '700', color: '#fff', letterSpacing: 0.5 },

  tabRow:      { flexDirection: 'row', gap: 10, marginBottom: 20 },
  tabPill:     { paddingHorizontal: 22, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.78)', borderWidth: 1.5, borderColor: colors.glassBorder },
  tabPillOn:   { backgroundColor: colors.accent, borderColor: colors.accent },
  tabPillTxt:  { ...type.body, fontWeight: '600', color: colors.textSub },
  tabPillTxtOn:{ color: '#fff' },

  // Full-gradient card (original design)
  card: {
    height: CARD_H,
    borderRadius: radius.xl,
    overflow: 'hidden',
    shadowColor: '#5A1C04',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 6,
  },
  cardInner:    { flex: 1, padding: 18 },
  cardTopRow:   { flexDirection: 'row', alignItems: 'flex-start' },
  cardTitle:    { flex: 1, fontSize: 17, fontWeight: '600', color: '#fff', letterSpacing: -0.2 },
  cardLogo:     { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center' },
  cardLogoChar: { fontSize: 15, fontWeight: '700', color: '#fff' },
  cardBadge:    { marginTop: 8, alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.22)', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  cardBadgeTxt: { fontSize: 9, fontWeight: '700', color: 'rgba(255,255,255,0.88)', letterSpacing: 0.8 },
  cardBudgetBar:  { height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  cardBudgetFill: { height: '100%', borderRadius: 1 },
  cardBudgetLbl:  { fontSize: 9, color: 'rgba(255,255,255,0.60)', marginTop: 3 },
  cardBalance:    { fontSize: 36, fontWeight: '300', color: '#fff', letterSpacing: -0.8 },
  cardBalanceSub: { fontSize: 13, color: 'rgba(255,255,255,0.70)', marginTop: 3 },

  // Dots
  dotsRow:   { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 14, marginBottom: 0, paddingBottom: 14 },
  dot:       { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(44,18,6,0.18)' },
  dotActive: { backgroundColor: colors.accent, width: 18, borderRadius: 3 },

  // Action row (minimal — no gear icon)
  actRow:       { flexDirection: 'row', marginTop: 20, marginBottom: 4, gap: 24 },
  actBtn:       { alignItems: 'center', gap: 6 },
  actIcon:      { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.85)', borderWidth: 1.5, borderColor: colors.glassBorder, alignItems: 'center', justifyContent: 'center', ...shadow.glass },
  actIconTxt:   { fontSize: 26, color: colors.accent, lineHeight: 32, fontWeight: '300' },
  actIconDots:  { fontSize: 18, color: colors.accent, letterSpacing: 2, fontWeight: '600', lineHeight: 24 },
  actLabel:     { fontSize: 11, color: colors.textSub, fontWeight: '500' },

  divider:     { height: 1, backgroundColor: colors.divider, marginVertical: 20 },
  sectionHdr:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  sectionTitle:{ ...type.heading, color: colors.text },
  seeAll:      { ...type.sub, color: colors.accent, fontWeight: '600' },
  seeAllBtn:   { alignItems: 'center', paddingVertical: 16 },
  seeAllBtnTxt:{ ...type.sub, color: colors.accent, fontWeight: '500' },

  // Transaction row
  txRow:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.divider },
  mavWrap:    { alignItems: 'center', justifyContent: 'center' },
  mavLetter:  { fontWeight: '700', color: '#fff' },
  txMerchant: { ...type.body, fontWeight: '500', color: colors.text },
  txMeta:     { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  txAmt:      { ...type.body, fontWeight: '500', color: colors.text },
  txAmtSub:   { fontSize: 11, color: colors.textMuted, marginTop: 1, textAlign: 'right' },
  emptyMsg:   { ...type.body, color: colors.textMuted, textAlign: 'center', marginTop: 36, lineHeight: 24 },

  // Budget tab
  budgetHdr:    { ...type.heading, color: colors.text, marginBottom: 16 },
  envCard:      { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder, marginBottom: 10, ...shadow.glass },
  envCardBlur:  { width: '100%' },
  envCardInner: { backgroundColor: colors.glass, padding: 18 },
  envHdr:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
  envName:      { ...type.heading, color: colors.text },
  envCat:       { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  envPeriodBadge:{ backgroundColor: 'rgba(192,88,26,0.10)', borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 3 },
  envPeriodTxt: { fontSize: 10, fontWeight: '600', color: colors.accent, letterSpacing: 0.4, textTransform: 'uppercase' },
  envLeft:      { ...type.sub, color: colors.textSub },
  envFooter:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  envSub:       { fontSize: 12, color: colors.textMuted },

  // Modals
  modalBg:       { flex: 1, backgroundColor: colors.bg },
  sectionDateHdr:{ ...type.label, color: colors.textMuted, paddingTop: 20, paddingBottom: 8 },

  potRow:    { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.glass, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.glassBorder, padding: 16 },
  potRowOn:  { borderColor: colors.accent },
  potName:   { ...type.body, fontWeight: '500', color: colors.text },
  potSub:    { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  potCheck:  { fontSize: 22, color: colors.textMuted, marginLeft: 12 },
  potCheckOn:{ color: colors.accent },

  // ManageCardSheet form — identical style to Add Expense / EnvelopesScreen form
  formScroll: { padding: 20, paddingBottom: 60, gap: 4 },
  formLabel:  { ...type.label, color: colors.textSub, marginTop: 14, marginBottom: 6 },
  optional:   { ...type.label, color: colors.textMuted, textTransform: 'none' as const, letterSpacing: 0 },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    padding: 14, ...type.body, color: colors.text, backgroundColor: colors.inputBg,
  },
  pillRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill:       { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg },
  pillOn:     { backgroundColor: colors.accent, borderColor: colors.accent },
  pillTxt:    { ...type.body, fontWeight: '500', color: colors.textSub },
  pillTxtOn:  { color: '#fff' },
  amountRow:  { flexDirection: 'row', gap: 10, alignItems: 'center' },
  amountWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14 },
  currSymbol: { ...type.body, fontWeight: '600', color: colors.textSub, marginRight: 6 },
  amountInput:{ flex: 1, paddingVertical: 14, fontSize: 22, fontWeight: '500', color: colors.text },
  currToggle: { flexDirection: 'column', gap: 4 },
  primaryBtn:    { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 12 },
  primaryBtnTxt: { ...type.body, fontWeight: '600', color: '#fff', fontSize: 16 },
});
