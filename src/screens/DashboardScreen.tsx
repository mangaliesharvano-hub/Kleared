import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, Image, Animated, ScrollView, TouchableOpacity,
  StyleSheet, Modal, SectionList, Dimensions, TextInput,
  KeyboardAvoidingView, Platform, Alert, PanResponder,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { SlideModal } from '../components/SlideScreen';
import SettingsScreen from './SettingsScreen';
import ScreenHeader from '../components/ScreenHeader';
import PillButton from '../components/PillButton';
import ProgressBar from '../components/ProgressBar';
import { loadData, saveData } from '../store/storage';
import { Account, AppData, AppSettings, Envelope, SavingsPot, Transaction } from '../types';
import { generateId } from '../utils/id';
import EnvelopeFormSheet from '../components/EnvelopeFormSheet';
import QuickAddModal from '../components/QuickAddModal';
import { formatEUR, formatMXN, toMXN } from '../utils/currency';
import { colors, fonts, radius, shadow, type } from '../theme';
import { useScrollY } from '../context/ScrollContext';

// ─── Constants ────────────────────────────────────────────────────────────────
const { width: W } = Dimensions.get('window');
const CARD_W   = W - 48;
const CARD_H   = 210;
const CARD_GAP = 14;
const SNAP     = CARD_W + CARD_GAP;

type Tab      = 'overview' | 'budget';
type CardItem = { kind: 'account'; account: Account } | { kind: 'pot'; pot: SavingsPot };
type RichTx   = Transaction & { envName: string };

const CARD_TYPES = ['Daily', 'Personal', 'Business', 'Cash', 'Savings', 'Other'] as const;

// ─── Card colour palette ──────────────────────────────────────────────────────
// spot  = concentrated radial-like glow anchored at top-left corner
// tint  = very subtle full-card wash so the rest of the card isn't completely neutral
const CARD_PALETTE: {
  id: string; label: string; swatch: string;
  spot: [string, string]; tint: [string, string];
}[] = [
  { id: 'ember',  label: 'Ember',  swatch: '#C85020',
    spot: ['rgba(220,90,30,0.72)',  'rgba(220,90,30,0.00)'],  tint: ['rgba(200,80,32,0.12)', 'rgba(80,24,4,0.06)']   },
  { id: 'violet', label: 'Violet', swatch: '#8B3DC8',
    spot: ['rgba(155,70,220,0.72)', 'rgba(155,70,220,0.00)'], tint: ['rgba(140,60,200,0.12)', 'rgba(60,20,120,0.06)'] },
  { id: 'ocean',  label: 'Ocean',  swatch: '#2860DC',
    spot: ['rgba(50,110,230,0.72)', 'rgba(50,110,230,0.00)'], tint: ['rgba(40,96,220,0.12)',  'rgba(20,48,140,0.06)'] },
  { id: 'teal',   label: 'Teal',   swatch: '#14908C',
    spot: ['rgba(20,160,155,0.72)', 'rgba(20,160,155,0.00)'], tint: ['rgba(20,150,140,0.12)', 'rgba(10,80,80,0.06)']  },
  { id: 'forest', label: 'Forest', swatch: '#1E9050',
    spot: ['rgba(32,170,88,0.72)',  'rgba(32,170,88,0.00)'],  tint: ['rgba(30,160,80,0.12)',  'rgba(10,80,40,0.06)']  },
  { id: 'rose',   label: 'Rose',   swatch: '#DC3C64',
    spot: ['rgba(228,65,108,0.72)', 'rgba(228,65,108,0.00)'], tint: ['rgba(220,60,100,0.12)', 'rgba(140,20,60,0.06)'] },
  { id: 'gold',   label: 'Gold',   swatch: '#C8A014',
    spot: ['rgba(210,170,24,0.72)', 'rgba(210,170,24,0.00)'], tint: ['rgba(200,160,20,0.12)', 'rgba(120,80,10,0.06)'] },
  { id: 'slate',  label: 'Slate',  swatch: '#506490',
    spot: ['rgba(88,108,155,0.72)', 'rgba(88,108,155,0.00)'], tint: ['rgba(80,100,144,0.12)', 'rgba(40,50,90,0.06)']  },
];
const CARD_COLOR_MAP = Object.fromEntries(
  CARD_PALETTE.map(c => [c.id, { spot: c.spot, tint: c.tint }])
) as Record<string, { spot: [string, string]; tint: [string, string] }>;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const MERC_COLORS = ['#FF6B6B', '#4D9EFF', '#4ADE80', '#FBBF24', '#A78BFA', '#F472B6'];
function merchantColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return MERC_COLORS[Math.abs(h) % MERC_COLORS.length];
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

// ─── Merchant avatar ──────────────────────────────────────────────────────────
function MerchantAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const letter = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <View style={[styles.mavWrap, { width: size, height: size, borderRadius: size / 2, backgroundColor: merchantColor(name) }]}>
      <Text style={[styles.mavLetter, { fontSize: size * 0.4 }]}>{letter}</Text>
    </View>
  );
}

// ─── Transaction row ──────────────────────────────────────────────────────────
function TxRow({ tx, rate }: { tx: RichTx; rate: number }) {
  const merchant = tx.store || tx.note || '—';
  const day      = new Date(tx.date).toLocaleDateString('en-US', { weekday: 'long' });
  const amtLabel = tx.currency === 'MXN' ? formatMXN(tx.amount) : formatEUR(tx.amount);
  const eurAmt   = tx.currency === 'MXN' ? tx.amount / rate : tx.amount;
  return (
    <View style={styles.txRow}>
      <MerchantAvatar name={merchant} size={44} />
      <View style={{ flex: 1 }}>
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

// ─── Card chip ────────────────────────────────────────────────────────────────
function CardChip() {
  const line = 'rgba(255,255,255,0.20)';
  return (
    <View style={{
      width: 38, height: 28, borderRadius: 5,
      backgroundColor: 'rgba(255,255,255,0.10)',
      borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
      overflow: 'hidden',
    }}>
      <View style={{ position: 'absolute', top: 9,  left: 0, right: 0, height: 1, backgroundColor: line }} />
      <View style={{ position: 'absolute', top: 18, left: 0, right: 0, height: 1, backgroundColor: line }} />
      <View style={{ position: 'absolute', left: 13, top: 0, bottom: 0, width: 1, backgroundColor: line }} />
      <View style={{ position: 'absolute', left: 25, top: 0, bottom: 0, width: 1, backgroundColor: line }} />
    </View>
  );
}

// ─── Account card ─────────────────────────────────────────────────────────────
function AccountCardView({ card, rate }: {
  card: CardItem; rate: number;
}) {
  const [showMXN, setShowMXN] = useState(false);

  let cardTitle = '', badgeLabel = '', colorId = 'ember';
  let primaryAmt = 0, primaryCcy = 'EUR';

  if (card.kind === 'account') {
    const acc  = card.account;
    cardTitle  = acc.name;
    badgeLabel = acc.type;
    primaryAmt = acc.balance;
    primaryCcy = acc.currency;
    colorId    = acc.cardColor;
  } else {
    const pot  = card.pot;
    cardTitle  = pot.name;
    badgeLabel = pot.type === 'investment' ? 'Investment' : 'Savings';
    primaryAmt = pot.amountEUR;
    primaryCcy = 'EUR';
    colorId    = pot.type === 'investment' ? 'ocean' : 'teal';
  }

  // brandLabel is derived from the card type — fully variable, changes with Account Type setting
  const brandLabel = badgeLabel.toUpperCase();

  const { spot, tint } = CARD_COLOR_MAP[colorId] ?? CARD_COLOR_MAP['ember'];

  const balStr = primaryCcy === 'EUR'
    ? (showMXN ? formatMXN(toMXN(primaryAmt, rate)) : formatEUR(primaryAmt))
    : (showMXN ? formatEUR(primaryAmt / rate)        : formatMXN(primaryAmt));

  return (
    <View style={[styles.card, { width: CARD_W }]}>
      {/* ── Layer 1: frosted blur base ── */}
      <BlurView intensity={65} tint="dark" style={StyleSheet.absoluteFill} />

      {/* ── Layer 2: very subtle full-card colour wash ── */}
      <LinearGradient
        colors={tint}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* ── Layer 3: main arc glow — 3-stop, transparent at corners ── */}
      <LinearGradient
        colors={[spot[1], spot[0], spot[1]]}
        start={{ x: 0.05, y: 0.68 }}
        end={{ x: 0.72, y: 0.05 }}
        style={StyleSheet.absoluteFill}
      />

      {/* ── Layer 4: secondary arc — adds body along left and top edges ── */}
      <LinearGradient
        colors={[spot[1], spot[0].replace(/[\d.]+\)$/, '0.38)'), spot[1]]}
        start={{ x: 0, y: 0.55 }}
        end={{ x: 0.60, y: 0 }}
        style={StyleSheet.absoluteFill}
      />

      {/* ── Layer 5: top-right cool shimmer ── */}
      <LinearGradient
        colors={['rgba(255,255,255,0.00)', 'rgba(255,255,255,0.09)', 'rgba(255,255,255,0.00)']}
        start={{ x: 0.7, y: 0 }}
        end={{ x: 1, y: 0.45 }}
        style={StyleSheet.absoluteFill}
      />

      {/* ── Layer 6: bottom-left faint warm bounce ── */}
      <LinearGradient
        colors={[spot[1], spot[0].replace(/[\d.]+\)$/, '0.18)'), spot[1]]}
        start={{ x: 0, y: 1 }}
        end={{ x: 0.45, y: 0.55 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.cardInner}>
        {/* Row 1: brand top-right — driven by Account Type setting */}
        <View style={styles.cardTopRow}>
          <View style={{ flex: 1 }} />
          <Text style={styles.cardBrand}>{brandLabel}</Text>
        </View>

        {/* Chip — sits lower on the card */}
        <View style={{ marginTop: 18 }}>
          <CardChip />
        </View>

        {/* Equal spacer above balance — centres it between chip and bottom row */}
        <View style={{ flex: 1 }} />

        {/* Balance — tap to toggle MXN ↔ EUR */}
        <TouchableOpacity onPress={() => setShowMXN(v => !v)} activeOpacity={0.85}>
          <Text style={styles.cardBalance}>{balStr}</Text>
        </TouchableOpacity>

        <View style={{ flex: 1 }} />

        {/* Bottom info */}
        <View style={styles.cardBottomRow}>
          <View style={styles.cardInfoCol}>
            <Text style={styles.cardInfoLabel}>Card Type</Text>
            <Text style={styles.cardInfoValue}>{badgeLabel}</Text>
          </View>
          <View style={styles.cardInfoCol}>
            <Text style={styles.cardInfoLabel}>Account</Text>
            <Text style={styles.cardInfoValue}>{cardTitle}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

// ─── CreateAccountSheet ──────────────────────────────────────────────────────
function CreateAccountSheet({ visible, onClose, settings, onSave }: {
  visible: boolean; onClose: () => void;
  settings: AppData['settings'];
  onSave: (updates: Partial<AppSettings>) => void;
}) {
  const [currency,  setCurrency]  = useState<'EUR' | 'MXN'>('EUR');
  const [name,      setName]      = useState('');
  const [cardType,  setCardType]  = useState('Personal');
  const [cardColor, setCardColor] = useState('ember');
  const [balance,   setBalance]   = useState('0.00');

  useEffect(() => {
    if (!visible) return;
    setCurrency('EUR'); setName(''); setBalance('0.00'); setCardType('Personal'); setCardColor('ember');
  }, [visible]);

  function save() {
    const balNum     = parseFloat(balance.replace(',', '.')) || 0;
    const newAccount: Account = {
      id:        generateId(),
      name:      name.trim() || (currency === 'EUR' ? 'Account' : 'Cash'),
      type:      cardType,
      currency,
      balance:   balNum,
      cardColor,
    };
    onSave({ accounts: [...(settings.accounts ?? []), newAccount] });
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScreenHeader title="Open Account" onBack={onClose} rightLabel="Open" onRight={save} />
        <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">

          <Text style={styles.formLabel}>Currency</Text>
          <View style={styles.pillRow}>
            <TouchableOpacity style={[styles.pill, currency === 'EUR' && styles.pillOn]} onPress={() => setCurrency('EUR')}>
              <Text style={[styles.pillTxt, currency === 'EUR' && styles.pillTxtOn]}>EUR €</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.pill, currency === 'MXN' && styles.pillOn]} onPress={() => setCurrency('MXN')}>
              <Text style={[styles.pillTxt, currency === 'MXN' && styles.pillTxtOn]}>MXN MX$</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.formLabel}>Account Name</Text>
          <TextInput
            style={styles.input}
            placeholder={currency === 'EUR' ? 'e.g. Wise, ING, ABN…' : 'e.g. Cash, Wallet…'}
            placeholderTextColor={colors.textMuted}
            value={name} onChangeText={setName} autoCapitalize="words"
          />

          <Text style={styles.formLabel}>Card Style</Text>
          <View style={styles.pillRow}>
            {CARD_TYPES.map(t => (
              <TouchableOpacity key={t} style={[styles.pill, cardType === t && styles.pillOn]} onPress={() => setCardType(t)}>
                <Text style={[styles.pillTxt, cardType === t && styles.pillTxtOn]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.formLabel}>Card Colour</Text>
          <View style={styles.swatchRow}>
            {CARD_PALETTE.map(c => (
              <TouchableOpacity
                key={c.id}
                style={[styles.swatch, { backgroundColor: c.swatch }, cardColor === c.id && styles.swatchActive]}
                onPress={() => setCardColor(c.id)}
                activeOpacity={0.8}
              >
                {cardColor === c.id && <View style={styles.swatchCheck} />}
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.formLabel}>Opening Balance</Text>
          <View style={styles.amountRow}>
            <View style={styles.amountWrap}>
              <Text style={styles.currSymbol}>{currency === 'MXN' ? 'MX$' : '€'}</Text>
              <TextInput
                style={styles.amountInput}
                placeholder="0.00"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                value={balance} onChangeText={setBalance} selectTextOnFocus
              />
            </View>
            <View style={styles.currToggle}>
              {(['EUR', 'MXN'] as const).map(c => (
                <TouchableOpacity key={c} style={[styles.pill, currency === c && styles.pillOn]} onPress={() => setCurrency(c)}>
                  <Text style={[styles.pillTxt, currency === c && styles.pillTxtOn]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity style={[styles.primaryBtn, { marginTop: 24 }]} onPress={save}>
            <Text style={styles.primaryBtnTxt}>Open Account</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── ManageCardSheet ──────────────────────────────────────────────────────────
function ManageCardSheet({ visible, onClose, card, settings, appData, onSave }: {
  visible: boolean; onClose: () => void; card: CardItem | null;
  settings: AppData['settings']; appData: AppData;
  onSave: (updates: Partial<AppSettings>) => void;
}) {
  const [name,      setName]     = useState('');
  const [cardType,  setCardType]  = useState('Daily');
  const [cardColor, setCardColor] = useState('ember');
  const [balance,   setBalance]   = useState('0.00');
  const [balCcy,    setBalCcy]    = useState<'EUR' | 'MXN'>('EUR');

  const suggestedEUR = (() => {
    const rate         = appData.settings.exchangeRate;
    const totalIncome  = appData.income.reduce((s, i) => s + i.amountEUR, 0);
    const totalFixed   = appData.fixedExpensesEUR.reduce((s, f) => s + f.amountEUR, 0)
                       + appData.fixedExpensesMXN.reduce((s, f) => s + f.amountEUR, 0) / rate;
    const totalSavings = appData.savingsPots.reduce((s, p) => s + p.amountEUR, 0);
    return Math.max(0, totalIncome - totalFixed - totalSavings);
  })();

  useEffect(() => {
    if (!visible || !card || card.kind !== 'account') return;
    const acc = card.account;
    setName(acc.name);
    setCardType(acc.type);
    setCardColor(acc.cardColor);
    setBalance(acc.balance.toFixed(2));
    setBalCcy(acc.currency);
  }, [visible, card?.kind]);

  function save() {
    if (!card || card.kind !== 'account') { onClose(); return; }
    const balNum = parseFloat(balance.replace(',', '.')) || 0;
    const acc    = card.account;
    const updatedAcc: Account = {
      ...acc,
      name:      name.trim() || acc.name,
      type:      cardType,
      cardColor,
      balance:   balNum,
      currency:  balCcy,
    };
    const accounts = (settings.accounts ?? []).map(a => a.id === acc.id ? updatedAcc : a);
    onSave({ accounts });
    onClose();
  }

  if (!card) return null;
  const isPot      = card.kind === 'pot';
  const sheetTitle = isPot ? card.pot.name : card.account.name;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        {isPot ? (
          <>
            <ScreenHeader title={sheetTitle} onBack={onClose} />
            <View style={{ padding: 20 }}>
              <Text style={styles.formLabel}>Allocated amount</Text>
              <Text style={{ fontFamily: fonts.regular, fontSize: 28, lineHeight: 36, color: colors.text }}>{formatEUR(card.pot.amountEUR)}</Text>
              <Text style={[styles.emptyMsg, { marginTop: 28 }]}>Manage this savings pot from the Funds tab.</Text>
            </View>
          </>
        ) : (
          <>
            <ScreenHeader title={`Edit ${sheetTitle}`} onBack={onClose} rightLabel="Save" onRight={save} />
            <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">
              <Text style={styles.formLabel}>Account Name</Text>
              <TextInput style={styles.input} placeholder="e.g. Wise, My Cash…" placeholderTextColor={colors.textMuted} value={name} onChangeText={setName} autoCapitalize="words" />
              <Text style={styles.formLabel}>Account Type</Text>
              <View style={styles.pillRow}>
                {CARD_TYPES.map(t => (
                  <TouchableOpacity key={t} style={[styles.pill, cardType === t && styles.pillOn]} onPress={() => setCardType(t)}>
                    <Text style={[styles.pillTxt, cardType === t && styles.pillTxtOn]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.formLabel}>Card Colour</Text>
              <View style={styles.swatchRow}>
                {CARD_PALETTE.map(c => (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.swatch, { backgroundColor: c.swatch }, cardColor === c.id && styles.swatchActive]}
                    onPress={() => setCardColor(c.id)}
                    activeOpacity={0.8}
                  >
                    {cardColor === c.id && <View style={styles.swatchCheck} />}
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.formLabel}>Current Balance</Text>
              <View style={styles.amountRow}>
                <View style={styles.amountWrap}>
                  <Text style={styles.currSymbol}>{balCcy === 'MXN' ? 'MX$' : '€'}</Text>
                  <TextInput style={styles.amountInput} placeholder="0.00" placeholderTextColor={colors.textMuted} keyboardType="decimal-pad" value={balance} onChangeText={setBalance} selectTextOnFocus />
                </View>
                <View style={styles.currToggle}>
                  {(['EUR', 'MXN'] as const).map(c => (
                    <TouchableOpacity key={c} style={[styles.pill, balCcy === c && styles.pillOn]} onPress={() => setBalCcy(c)}>
                      <Text style={[styles.pillTxt, balCcy === c && styles.pillTxtOn]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              {card.kind === 'account' && card.account.currency === 'EUR' && suggestedEUR > 0 ? (
                <TouchableOpacity onPress={() => { setBalance(suggestedEUR.toFixed(2)); setBalCcy('EUR'); }}>
                  <Text style={styles.balanceHint}>Suggested: {formatEUR(suggestedEUR)}  (Income − Bills − Savings)  — tap to use</Text>
                </TouchableOpacity>
              ) : null}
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
  const sections = (() => {
    const sorted = [...txs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const map = new Map<string, RichTx[]>();
    for (const t of sorted) {
      const key = new Date(t.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return Array.from(map.entries()).map(([t, data]) => ({ title: t, data }));
  })();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.modalBg, { paddingTop: insets.top }]}>
        <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
          <ScreenHeader title={title} onBack={onClose} />
          <SectionList sections={sections} keyExtractor={item => item.id}
            stickySectionHeadersEnabled={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
            renderSectionHeader={({ section }) => <Text style={styles.sectionDateHdr}>{section.title}</Text>}
            renderItem={({ item }) => <TxRow tx={item} rate={rate} />}
          />
        </SafeAreaView>
      </View>
    </Modal>
  );
}

// ─── Delete confirm bottom sheet ─────────────────────────────────────────────
function DeleteConfirmSheet({ visible, onClose, onConfirm, cardName }: {
  visible: boolean; onClose: () => void; onConfirm: () => void; cardName: string;
}) {
  const translateY      = useRef(new Animated.Value(400)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (visible) {
      setShown(true);
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, tension: 80, friction: 20, useNativeDriver: true }),
        Animated.timing(backdropOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, { toValue: 400, duration: 260, useNativeDriver: true }),
        Animated.timing(backdropOpacity, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start(() => setShown(false));
    }
  }, [visible]);

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: (_, g) => { if (g.dy > 0) translateY.setValue(g.dy); },
    onPanResponderRelease: (_, g) => {
      if (g.dy > 80 || g.vy > 0.5) {
        onClose();
      } else {
        Animated.spring(translateY, { toValue: 0, tension: 80, friction: 20, useNativeDriver: true }).start();
      }
    },
  })).current;

  if (!shown) return null;

  return (
    <Modal visible={shown} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      {/* Backdrop — taps dismiss, fades independently of sheet */}
      <Animated.View style={[StyleSheet.absoluteFill, dc.backdrop, { opacity: backdropOpacity }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
      </Animated.View>

      {/* Sheet — anchored to bottom, slides up to its own height */}
      <Animated.View style={[dc.sheet, { transform: [{ translateY }] }]} {...pan.panHandlers}>
        <View style={dc.handle} />
        <TouchableOpacity style={dc.closeBtn} onPress={onClose} activeOpacity={0.7}>
          <Text style={dc.closeTxt}>✕</Text>
        </TouchableOpacity>
        <Text style={dc.title}>Delete account?</Text>
        <Text style={dc.subtitle}>This action cannot be undone.</Text>
        <View style={dc.divider} />
        <PillButton
          label={`Delete ${cardName}`}
          variant="danger"
          onPress={onConfirm}
          style={{ alignSelf: 'stretch' }}
        />
        <TouchableOpacity onPress={onClose} style={dc.cancelRow} activeOpacity={0.7}>
          <Text style={dc.cancelTxt}>Cancel</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

const dc = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.65)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#1C1D1A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingHorizontal: 24,
    paddingBottom: 52,
  },
  handle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignSelf: 'center', marginBottom: 20,
  },
  closeBtn: {
    position: 'absolute', top: 16, right: 20,
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  closeTxt:  { fontFamily: fonts.regular, fontSize: 13, color: 'rgba(255,255,255,0.80)', lineHeight: 15 },
  title:     { fontFamily: fonts.semiBold, fontSize: 20, lineHeight: 26, color: colors.text, marginBottom: 8 },
  subtitle:  { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.textMuted, marginBottom: 24 },
  divider:   { height: 1, backgroundColor: colors.divider, marginBottom: 24 },
  cancelRow: { alignItems: 'center', marginTop: 14 },
  cancelTxt: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20, color: colors.textMuted },
});

// ─── Card detail sheet ────────────────────────────────────────────────────────
function CardDetailSheet({ visible, onClose, card, settings, appData, onSave, onDelete }: {
  visible: boolean; onClose: () => void; card: CardItem | null;
  settings: AppData['settings']; appData: AppData;
  onSave: (updates: Partial<AppSettings>) => void;
  onDelete: (accountId: string) => void;
}) {
  const [showEdit,   setShowEdit]   = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const rate = settings.exchangeRate;

  if (!card) return null;

  const isPot    = card.kind === 'pot';
  const cardName = isPot ? card.pot.name : card.account.name;

  return (
    <SlideModal visible={visible} onHide={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
        <ScreenHeader title={cardName} onBack={onClose} />
        <ScrollView contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
          <View style={styles.detailCardWrap}>
            <AccountCardView card={card} rate={rate} />
          </View>
          {!isPot && (
            <>
              {/* ── Section header — sentence case + underline ── */}
              <View style={styles.manageSectionHdr}>
                <Text style={styles.manageSectionTitle}>Manage card</Text>
                <View style={styles.manageSectionLine} />
              </View>

              {/* ── Flat rows — no bubble, icon circle + label + chevron ── */}
              <TouchableOpacity style={styles.manageRow} activeOpacity={0.65} onPress={() => setShowEdit(true)}>
                <View style={styles.manageIconWrap}>
                  <Image
                    source={require('../assets/icons/Edit_Icon.png')}
                    style={{ width: 22, height: 22 }}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.manageRowLabel}>Edit card</Text>
                <Text style={styles.manageChevron}>›</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.manageRow} activeOpacity={0.65} onPress={() => setShowDelete(true)}>
                <View style={[styles.manageIconWrap, styles.manageIconDanger]}>
                  <Text style={styles.manageIconDangerTxt}>⌫</Text>
                </View>
                <Text style={styles.manageRowLabel}>Delete account</Text>
                <Text style={styles.manageChevron}>›</Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
      <ManageCardSheet
        visible={showEdit}
        onClose={() => setShowEdit(false)}
        card={card}
        settings={settings}
        appData={appData}
        onSave={onSave}
      />
      {!isPot && (
        <DeleteConfirmSheet
          visible={showDelete}
          onClose={() => setShowDelete(false)}
          cardName={cardName}
          onConfirm={() => {
            setShowDelete(false);
            onClose();
            if (card.kind === 'account') onDelete(card.account.id);
          }}
        />
      )}
    </SlideModal>
  );
}

// ─── Split amount display ─────────────────────────────────────────────────────
function SplitAmt({ eur, showMXN, rate, symSize, numSize, color = '#fff' }: {
  eur: number; showMXN: boolean; rate: number;
  symSize: number; numSize: number; color?: string;
}) {
  const str        = showMXN ? formatMXN(toMXN(Math.abs(eur), rate)) : formatEUR(Math.abs(eur));
  const firstDigit = str.search(/\d/);
  const sym        = str.slice(0, firstDigit);
  const num        = str.slice(firstDigit);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      <Text style={{ fontFamily: fonts.regular, fontSize: symSize, color, marginTop: (numSize - symSize) * 0.55 }}>{sym}</Text>
      <Text style={{ fontFamily: fonts.regular, fontSize: numSize, color, letterSpacing: -0.5 }}>{num}</Text>
    </View>
  );
}

// ─── Budget tab ───────────────────────────────────────────────────────────────
function BudgetTab({ data, rate, onManageEnvelope, onAddEnvelope, onReload }: {
  data: AppData; rate: number;
  onManageEnvelope: (env: Envelope) => void;
  onAddEnvelope: () => void;
  onReload: () => Promise<void>;
}) {
  const { envelopes, income, savingsPots, settings } = data;
  const [showMXN,        setShowMXN]        = useState(false);
  const [showEditPeriod, setShowEditPeriod] = useState(false);
  const [periodDayInput, setPeriodDayInput] = useState('');

  const startDay = settings.budgetStartDay ?? 1;
  const now      = new Date();
  const periodStart = now.getDate() >= startDay
    ? new Date(now.getFullYear(), now.getMonth(), startDay)
    : new Date(now.getFullYear(), now.getMonth() - 1, startDay);
  const periodEnd   = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, startDay - 1);
  const fmtD = (d: Date) => `${d.getDate()} ${d.toLocaleDateString('en-US', { month: 'short' })}`;
  const rangeLabel  = `${fmtD(periodStart)} – ${fmtD(periodEnd)}`;

  const totalIncomeEUR = income.reduce((s, i) => s + i.amountEUR, 0);
  const totalFundsEUR  = savingsPots.reduce((s, p) => s + p.amountEUR, 0);
  const incomingEUR    = Math.max(0, totalIncomeEUR - totalFundsEUR);
  const totalSpentEUR  = envelopes.reduce((s, e) => {
    const start = periodStartOf(e.period ?? 'monthly');
    return s + e.transactions
      .filter(t => new Date(t.date) >= start)
      .reduce((a, t) => a + (t.currency === 'MXN' ? t.amount / rate : t.amount), 0);
  }, 0);
  const availableEUR = incomingEUR - totalSpentEUR;

  function fmt(eur: number) {
    return showMXN ? formatMXN(toMXN(eur, rate)) : formatEUR(eur);
  }

  async function savePeriodDay() {
    const d = parseInt(periodDayInput, 10);
    if (isNaN(d) || d < 1 || d > 28) {
      Alert.alert('Invalid day', 'Enter a day between 1 and 28.');
      return;
    }
    const appData = await loadData();
    appData.settings = { ...appData.settings, budgetStartDay: d };
    await saveData(appData);
    setShowEditPeriod(false);
    await onReload();
  }

  return (
    <>
      <View style={styles.cleoCard}>
        <View style={styles.cleoCardHdr}>
          <Text style={styles.cleoCardTitle}>Budget</Text>
          <TouchableOpacity onPress={() => { setPeriodDayInput(String(startDay)); setShowEditPeriod(true); }} activeOpacity={0.7}>
            <Text style={styles.cleoCardPeriod}>{rangeLabel}  ✎</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => setShowMXN(v => !v)} activeOpacity={0.8} style={{ marginBottom: 16 }}>
          <SplitAmt eur={Math.abs(availableEUR)} showMXN={showMXN} rate={rate} symSize={18} numSize={44}
            color={availableEUR < 0 ? colors.expense : '#fff'} />
          <Text style={styles.cleoBigAmtSub}>{availableEUR >= 0 ? 'available' : 'over budget'}  ·  tap to toggle</Text>
        </TouchableOpacity>

        <View style={styles.cleoCellRow}>
          <View style={styles.cleoCell}>
            <SplitAmt eur={incomingEUR} showMXN={showMXN} rate={rate} symSize={11} numSize={22} />
            <Text style={styles.cleoCellLabel}>Incoming</Text>
          </View>
          <View style={styles.cleoCellDivider} />
          <View style={styles.cleoCell}>
            <SplitAmt eur={totalSpentEUR} showMXN={showMXN} rate={rate} symSize={11} numSize={22}
              color={totalSpentEUR > incomingEUR ? colors.expense : '#fff'} />
            <Text style={styles.cleoCellLabel}>Outgoing</Text>
          </View>
        </View>

        <PillButton
          label={envelopes.length === 0 ? 'Set up a budget' : 'Manage budgets'}
          onPress={onAddEnvelope}
          variant="secondary"
          activeOpacity={0.85}
        />
      </View>

      {envelopes.length === 0 ? (
        <Text style={styles.emptyMsg}>Tap the button above to create your first budget</Text>
      ) : envelopes.map(env => {
        const period    = env.period ?? 'monthly';
        const start     = periodStartOf(period);
        const spent     = env.transactions.filter(t => new Date(t.date) >= start)
          .reduce((s, t) => s + (t.currency === 'MXN' ? t.amount / rate : t.amount), 0);
        const remaining = env.budgetEUR - spent;
        const progress  = env.budgetEUR > 0 ? spent / env.budgetEUR : 0;
        const pLabel    = period === 'daily' ? 'Daily' : period === 'weekly' ? 'Weekly' : 'Monthly';
        return (
          <TouchableOpacity key={env.id} style={styles.envCard} activeOpacity={0.82} onPress={() => onManageEnvelope(env)}>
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
                  {remaining >= 0
                    ? `${showMXN ? formatMXN(toMXN(remaining, rate)) : formatEUR(remaining)} left`
                    : `${showMXN ? formatMXN(toMXN(Math.abs(remaining), rate)) : formatEUR(Math.abs(remaining))} over`}
                </Text>
                <ProgressBar progress={progress} />
                <View style={styles.envFooter}>
                  <Text style={styles.envSub}>{fmt(spent)} spent</Text>
                  <Text style={styles.envSub}>{fmt(env.budgetEUR)} budget</Text>
                </View>
              </View>
            </BlurView>
          </TouchableOpacity>
        );
      })}

      <Modal visible={showEditPeriod} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowEditPeriod(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <ScreenHeader title="Budget Period" onBack={() => setShowEditPeriod(false)} rightLabel="Save" onRight={savePeriodDay} />
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ padding: 20, gap: 4 }} keyboardShouldPersistTaps="handled">
              <Text style={styles.formLabel}>Budget starts on day</Text>
              <View style={styles.amountWrap}>
                <TextInput style={[styles.amountInput, { flex: 1 }]} keyboardType="number-pad" value={periodDayInput} onChangeText={setPeriodDayInput} placeholder="1" placeholderTextColor={colors.textMuted} selectTextOnFocus autoFocus />
              </View>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 8, lineHeight: 18 }}>
                Enter a day between 1 and 28.{'\n'}Current period: {rangeLabel}
              </Text>
              <TouchableOpacity style={[styles.primaryBtn, { marginTop: 24 }]} onPress={savePeriodDay}>
                <Text style={styles.primaryBtnTxt}>Save</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function DashboardScreen() {
  const [data,          setData]          = useState<AppData | null>(null);
  const [tab,           setTab]           = useState<Tab>('overview');
  const [activeCardIdx, setActive]        = useState(0);
  const [showSettings,     setShowSettings]     = useState(false);
  const [showAllTx,        setShowAllTx]        = useState(false);
  const [showCardDetail,   setShowCardDetail]   = useState(false);
  const [detailCard,       setDetailCard]       = useState<CardItem | null>(null);
  const [showBudgetForm,   setShowBudgetForm]   = useState(false);
  const [editingEnv,       setEditingEnv]       = useState<Envelope | undefined>(undefined);
  const [showExpense,      setShowExpense]      = useState(false);
  const [showCreateAcct,   setShowCreateAcct]   = useState(false);

  const scrollY = useScrollY();
  const insets  = useSafeAreaInsets();
  useFocusEffect(useCallback(() => { loadData().then(setData); }, []));

  async function reloadData() { const d = await loadData(); setData(d); }

  if (!data) return null;

  const { settings, envelopes, savingsPots } = data;
  const rate = settings.exchangeRate;

  const accounts   = settings.accounts ?? [];
  const pinnedIds  = settings.dashboardPots ?? [];
  const pinnedPots = pinnedIds.map(id => savingsPots.find(p => p.id === id)).filter(Boolean) as SavingsPot[];
  const cards: CardItem[] = [
    ...accounts.map(account => ({ kind: 'account' as const, account })),
    ...pinnedPots.map(pot => ({ kind: 'pot' as const, pot })),
  ];
  const safeIdx  = cards.length > 0 ? Math.min(activeCardIdx, cards.length - 1) : 0;
  const curCard  = cards[safeIdx];
  const curTitle = curCard?.kind === 'pot' ? curCard.pot.name : curCard?.account?.name ?? '';

  const allTx: RichTx[] = envelopes
    .flatMap(env => env.transactions.map(t => ({ ...t, envName: env.name })))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const filteredTx: RichTx[] = curCard?.kind === 'account'
    ? allTx.filter(t => t.account === curCard.account.name)
    : [];

  async function updateSettings(s: typeof settings) {
    const next = { ...data!, settings: s };
    setData(next);
    await saveData(next);
  }
  async function handleManageSave(updates: Partial<AppSettings>) {
    await updateSettings({ ...settings, ...updates });
  }

  async function handleDeleteCard(accountId: string) {
    setActive(0);
    setShowCardDetail(false);
    await handleManageSave({ accounts: accounts.filter(a => a.id !== accountId) });
  }

  const initials    = getInitials(settings.ownerName ?? 'SM');
  const avatarColor = settings.avatarColor ?? colors.accent;

  const totalBalanceMXN = accounts.reduce((sum, acc) =>
    sum + (acc.currency === 'EUR' ? toMXN(acc.balance, rate) : acc.balance), 0);

  // Header occupies: paddingTop(insets.top) + avatar(40) + paddingBottom(14)
  const HEADER_H = insets.top + 54;

  return (
    <>
      <View style={styles.container}>

        {/* ── Transparent sticky header — absolutely positioned ── */}
        <View style={[styles.stickyHeader, { paddingTop: insets.top }]}>
          <TouchableOpacity
            style={[styles.avatarBtn, { backgroundColor: avatarColor }]}
            onPress={() => setShowSettings(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.avatarTxt}>{initials}</Text>
          </TouchableOpacity>
          <PillButton label="Open" icon="+" variant="tertiary" onPress={() => setShowCreateAcct(true)} />
        </View>

        <Animated.ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: HEADER_H + 16 }]}
          showsVerticalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true },
          )}
          scrollEventThrottle={16}
        >
          {accounts.length === 0 ? (
            /* ── Empty state ─────────────────────────────────── */
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateTitle}>No accounts yet</Text>
              <Text style={styles.emptyStateSub}>Add your first account to start tracking your balance</Text>
              <PillButton label="Open account" icon="+" variant="tertiary" onPress={() => setShowCreateAcct(true)} />
            </View>
          ) : (
            <>
              {/* ── Balance hero ───────────────────────────────── */}
              <View style={styles.balanceSection}>
                <Text style={styles.balanceLabel}>Total balance</Text>
                <Text style={styles.balanceAmount}>{formatMXN(totalBalanceMXN)}</Text>
              </View>
            </>
          )}

          {/* ── Tab selector ───────────────────────────────── */}
          <View style={styles.tabRow}>
            {(['overview', 'budget'] as const).map(t => (
              <PillButton
                key={t}
                label={t.charAt(0).toUpperCase() + t.slice(1)}
                onPress={() => setTab(t)}
                variant={tab === t ? 'solid' : 'secondary'}
                activeOpacity={0.7}
              />
            ))}
          </View>

          {tab === 'overview' ? (
            <>
              {/* ── Card carousel ─────────────────────────── */}
              <View style={styles.carouselWrap}>
                <ScrollView
                  horizontal
                  snapToInterval={SNAP}
                  decelerationRate="fast"
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.carouselContent}
                  onMomentumScrollEnd={e =>
                    setActive(Math.round(e.nativeEvent.contentOffset.x / SNAP))
                  }
                >
                  {cards.map((card, i) => (
                    <TouchableOpacity
                      key={i}
                      style={{ marginRight: CARD_GAP }}
                      activeOpacity={0.92}
                      onPress={() => { setDetailCard(card); setShowCardDetail(true); }}
                    >
                      <AccountCardView card={card} rate={rate} />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <View style={styles.dotsRow}>
                  {cards.map((_, i) => (
                    <View key={i} style={[styles.dot, i === safeIdx && styles.dotActive]} />
                  ))}
                </View>
              </View>

              {/* ── Transactions ──────────────────────────── */}
              <View style={styles.txSection}>
                <View style={styles.sectionHdr}>
                  <Text style={styles.sectionTitle}>Transactions</Text>
                  {filteredTx.length > 0 && (
                    <TouchableOpacity onPress={() => setShowAllTx(true)} activeOpacity={0.7}>
                      <Text style={styles.seeAll}>See all</Text>
                    </TouchableOpacity>
                  )}
                </View>
                {filteredTx.length === 0
                  ? <Text style={styles.emptyMsg}>No {curTitle} transactions yet</Text>
                  : filteredTx.slice(0, 5).map(tx => <TxRow key={tx.id} tx={tx} rate={rate} />)
                }
              </View>
            </>
          ) : (
            <BudgetTab
              data={data}
              rate={rate}
              onManageEnvelope={env => { setEditingEnv(env); setShowBudgetForm(true); }}
              onAddEnvelope={() => { setEditingEnv(undefined); setShowBudgetForm(true); }}
              onReload={reloadData}
            />
          )}
        </Animated.ScrollView>

        {/* FAB */}
        <TouchableOpacity
          style={[styles.fab, { bottom: insets.bottom + 28 }]}
          activeOpacity={0.85}
          onPress={() => setShowExpense(true)}
        >
          <Text style={styles.fabTxt}>+</Text>
        </TouchableOpacity>
      </View>

      <QuickAddModal visible={showExpense} onClose={() => setShowExpense(false)} onSaved={reloadData} />
      <EnvelopeFormSheet visible={showBudgetForm} onClose={() => setShowBudgetForm(false)} onSaved={reloadData} initial={editingEnv} />
      <SlideModal visible={showSettings} onHide={() => setShowSettings(false)}>
        <SettingsScreen onClose={() => setShowSettings(false)} />
      </SlideModal>
      <AllTransactionsModal visible={showAllTx} onClose={() => setShowAllTx(false)}
        title={`${curTitle} transactions`} txs={filteredTx} rate={rate} />
      <CreateAccountSheet visible={showCreateAcct} onClose={() => setShowCreateAcct(false)}
        settings={settings} onSave={handleManageSave} />
      <CardDetailSheet visible={showCardDetail} onClose={() => setShowCardDetail(false)}
        card={detailCard} settings={settings} appData={data} onSave={handleManageSave} onDelete={handleDeleteCard} />
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  scroll:    { paddingHorizontal: 24, paddingTop: 4, paddingBottom: 120 },

  // ── Sticky header — absolute, transparent ──────────
  stickyHeader: {
    position: 'absolute', top: 0, left: 0, right: 0,
    zIndex: 10,
    paddingHorizontal: 24,
    paddingBottom: 14,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarBtn:  { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarTxt:  { fontFamily: fonts.bold, fontSize: 13, color: '#fff', letterSpacing: 0.5 },

  // ── Empty state ─────────────────────────────────────
  emptyState:      { alignItems: 'center', paddingTop: 48, paddingBottom: 32, gap: 12 },
  emptyStateTitle: { fontFamily: fonts.semiBold, fontSize: 20, lineHeight: 26, color: colors.text, letterSpacing: -0.3 },
  emptyStateSub:   { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center', paddingHorizontal: 16 },

  // ── Balance hero ───────────────────────────────────
  balanceSection: { paddingBottom: 24 },
  balanceLabel:   { fontFamily: fonts.regular, fontSize: 13, lineHeight: 16, color: colors.textMuted, marginBottom: 4 },
  balanceAmount:  { fontFamily: fonts.medium, fontSize: 22, lineHeight: 28, color: colors.text, letterSpacing: -0.4 },

  // ── Tab selector ──────────────────────────────────
  tabRow:        { flexDirection: 'row', gap: 8, paddingBottom: 20 },

  // ── Card carousel ─────────────────────────────────
  carouselWrap:    { marginHorizontal: -24, marginBottom: 32 },
  carouselContent: { paddingLeft: 24, paddingRight: 12, paddingVertical: 4 },
  card: {
    height: CARD_H, borderRadius: 22, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
    ...shadow.card,
  },
  cardGlassEdge:  { position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.45)' },
  cardInner:      { flex: 1, padding: 20 },
  cardTopRow:     { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  // All card text: thin, uppercase, letter-spaced — etched-into-glass aesthetic
  cardBrand: {
    fontFamily: fonts.regular, fontSize: 11, color: 'rgba(255,255,255,0.70)',
    letterSpacing: 2.5, textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6,
  },
  cardBalance: {
    fontFamily: fonts.light, fontSize: 26, lineHeight: 32, color: 'rgba(255,255,255,0.72)',
    letterSpacing: 0.2,
    textShadowColor: 'rgba(0,0,0,0.50)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8,
  },
  cardBalanceSub: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 15, color: 'rgba(255,255,255,0.35)', marginTop: 4, letterSpacing: 0.5 },
  cardBottomRow:  { flexDirection: 'row', gap: 24 },
  cardInfoCol:    { gap: 3 },
  cardInfoLabel: {
    fontFamily: fonts.regular, fontSize: 8, color: 'rgba(255,255,255,0.30)',
    letterSpacing: 1.2, textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3,
  },
  cardInfoValue: {
    fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: 'rgba(255,255,255,0.62)',
    letterSpacing: 1.0, textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4,
  },
  dotsRow:        { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 14 },
  dot:            { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.20)' },
  dotActive:      { backgroundColor: colors.accent, width: 20, borderRadius: 3 },

  // ── Transactions ──────────────────────────────────
  txSection:    { paddingTop: 4 },
  sectionHdr:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontFamily: fonts.medium, fontSize: 22, lineHeight: 28, letterSpacing: -0.4, color: colors.text },
  seeAll:       { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.accent },

  txRow:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
  mavWrap:    { alignItems: 'center', justifyContent: 'center' },
  mavLetter:  { fontFamily: fonts.bold, color: '#fff' },
  txMerchant: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.text, letterSpacing: -0.2 },
  txMeta:     { fontFamily: fonts.regular,  fontSize: 13, lineHeight: 17, color: colors.textMuted, marginTop: 1 },
  txAmt:      { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.text, letterSpacing: -0.2 },
  txAmtSub:   { fontFamily: fonts.regular,  fontSize: 12, lineHeight: 16, color: colors.textMuted, marginTop: 1, textAlign: 'right' },
  emptyMsg:   { fontFamily: fonts.regular,  fontSize: 15, lineHeight: 22, color: colors.textMuted, textAlign: 'center', paddingTop: 40 },

  // ── Budget tab ────────────────────────────────────
  cleoCard:       { backgroundColor: '#47201C', borderRadius: radius.xl, padding: 24, marginBottom: 16, shadowColor: '#47201C', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 18, elevation: 6 },
  cleoCardHdr:    { marginBottom: 20 },
  cleoCardTitle:  { fontFamily: fonts.semiBold, fontSize: 20, lineHeight: 26, color: '#fff', letterSpacing: -0.3 },
  cleoCardPeriod: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.55)', marginTop: 4 },
  cleoBigAmtSub:  { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.50)', marginBottom: 16 },
  cleoCellRow:    { flexDirection: 'row', marginBottom: 20 },
  cleoCell:       { flex: 1, alignItems: 'center', paddingVertical: 16, backgroundColor: 'rgba(255,255,255,0.10)', borderRadius: radius.md },
  cleoCellDivider:{ width: 10 },
  cleoCellLabel:  { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: 'rgba(255,255,255,0.55)', marginTop: 4 },

  envCard:       { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.glassBorder, marginBottom: 12, ...shadow.glass },
  envCardBlur:   { width: '100%' },
  envCardInner:  { backgroundColor: colors.glass, padding: 20 },
  envHdr:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  envName:       { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24, letterSpacing: -0.1, color: colors.text },
  envCat:        { fontFamily: fonts.regular,  fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 2 },
  envPeriodBadge:{ backgroundColor: 'rgba(192,88,26,0.10)', borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 4 },
  envPeriodTxt:  { fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, color: colors.accent, letterSpacing: 0.5, textTransform: 'uppercase' },
  envLeft:       { fontFamily: fonts.regular,  fontSize: 14, lineHeight: 20, color: colors.textSub },
  envFooter:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  envSub:        { fontFamily: fonts.regular,  fontSize: 12, lineHeight: 16, color: colors.textMuted },

  // ── FAB ───────────────────────────────────────────
  fab:    { position: 'absolute', right: 24, width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.45, shadowRadius: 14, elevation: 8 },
  fabTxt: { fontFamily: fonts.regular, fontSize: 30, lineHeight: 36, color: '#fff' },

  // ── Card detail sheet ─────────────────────────────
  detailCardWrap:    { paddingHorizontal: 24, paddingVertical: 32, alignItems: 'center' },
  manageSectionHdr:  { paddingHorizontal: 24, paddingTop: 4, paddingBottom: 0 },
  manageSectionTitle:{ fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.text, marginBottom: 6 },
  manageSectionLine: { height: 1, backgroundColor: colors.divider },
  manageRow:         { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 24, gap: 16 },
  manageRowDivider:  { height: 1, backgroundColor: colors.divider, marginLeft: 24 + 36 + 16 },
  manageIconWrap:       { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  manageIconDanger:     { borderColor: 'rgba(200,60,60,0.45)', backgroundColor: 'rgba(200,60,60,0.10)' },
  manageIconDangerTxt:  { fontSize: 18, color: colors.expense },
  manageRowLabel:    { flex: 1, fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.text },
  manageChevron:     { fontFamily: fonts.regular, fontSize: 20, lineHeight: 24, color: colors.textMuted },

  // ── Shared / Modals ───────────────────────────────
  divider:       { height: 1, backgroundColor: colors.divider, marginVertical: 24 },
  modalBg:       { flex: 1, backgroundColor: colors.bg },
  sectionDateHdr:{ fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.4, textTransform: 'uppercase', color: colors.textMuted, paddingTop: 20, paddingBottom: 8 },

  potRow:    { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.glass, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.glassBorder, padding: 16 },
  potRowOn:  { borderColor: colors.accent },
  potName:   { fontFamily: fonts.medium,  fontSize: 16, lineHeight: 22, color: colors.text },
  potSub:    { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 2 },
  potCheck:  { fontFamily: fonts.regular, fontSize: 22, color: colors.textMuted, marginLeft: 12 },
  potCheckOn:{ color: colors.accent },

  swatchRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  swatch:       { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  swatchActive: { borderWidth: 2.5, borderColor: '#fff' },
  swatchCheck:  { width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff' },

  formScroll:    { padding: 24, paddingBottom: 60, gap: 4 },
  formLabel:     { ...type.label, color: colors.textSub, marginTop: 16, marginBottom: 8 },
  input:         { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 14, ...type.body, color: colors.text, backgroundColor: colors.inputBg },
  pillRow:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill:          { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg },
  pillOn:        { backgroundColor: colors.accent, borderColor: colors.accent },
  pillTxt:       { fontFamily: fonts.medium,   fontSize: 16, lineHeight: 22, color: colors.textSub },
  pillTxtOn:     { color: '#fff' },
  amountRow:     { flexDirection: 'row', gap: 10, alignItems: 'center' },
  amountWrap:    { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14 },
  currSymbol:    { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.textSub, marginRight: 6 },
  amountInput:   { flex: 1, paddingVertical: 14, fontFamily: fonts.medium, fontSize: 22, color: colors.text },
  currToggle:    { flexDirection: 'column', gap: 4 },
  primaryBtn:    { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 16 },
  primaryBtnTxt: { fontFamily: fonts.semiBold, fontSize: 16, lineHeight: 22, color: '#fff' },
  balanceHint:   { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.accent, marginTop: 8 },
});
