import { useCallback, useRef, useState } from 'react';
// Note: EXPO_PUBLIC_ANTHROPIC_API_KEY must be set in .env (never commit that file)
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { loadData, saveData } from '../store/storage';
import { AppData, Envelope, Transaction } from '../types';
import { generateId } from '../utils/id';
import { formatEUR, formatMXN } from '../utils/currency';
import { colors, fonts, radius } from '../theme';
import { API_KEY, callKlean, buildContext, ApiMessage } from '../services/klean';

// ─── Types ────────────────────────────────────────────────────────────────────
type Role = 'user' | 'assistant' | 'system';

interface DisplayMessage {
  id:      string;
  role:    Role;
  text:    string;
  pending?: boolean;  // thinking indicator
}

interface PendingAction {
  toolUseId: string;
  toolName:  string;
  input:     Record<string, any>;
  summary:   string;           // human-readable one-liner
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function actionSummary(name: string, input: Record<string, any>, rate: number): string {
  if (name === 'add_expense') {
    const amt = input.currency === 'MXN'
      ? `${formatMXN(input.amount)} (${formatEUR(input.amount / rate)})`
      : formatEUR(input.amount);
    return `Add ${amt} at ${input.merchant} → ${input.category} (${input.account})`;
  }
  if (name === 'create_budget') {
    return `Create "${input.name}" budget: ${formatEUR(input.budgetEUR)}/${input.period}`;
  }
  if (name === 'edit_budget') {
    return `Update "${input.name}" budget to ${formatEUR(input.budgetEUR)}${input.period ? `/${input.period}` : ''}`;
  }
  return name;
}

// ─── Execute tool on AppData ──────────────────────────────────────────────────
async function executeTool(name: string, input: Record<string, any>): Promise<string> {
  const data = await loadData();
  const rate  = data.settings.exchangeRate;

  if (name === 'add_expense') {
    const envelope = data.envelopes.find(
      e => e.name.toLowerCase() === input.category.toLowerCase() ||
           e.category?.toLowerCase() === input.category.toLowerCase(),
    ) ?? data.envelopes[0]; // fall back to first envelope if no match

    if (!envelope) return 'No budget envelopes found. Create one first.';

    const tx: Transaction = {
      id:      generateId(),
      amount:  input.amount,
      currency: input.currency,
      note:    input.note ?? '',
      date:    new Date().toISOString(),
      store:   input.merchant,
      account: input.account,
    };
    envelope.transactions.push(tx);
    await saveData(data);
    return `Added ${input.currency === 'MXN' ? formatMXN(input.amount) : formatEUR(input.amount)} at ${input.merchant} to "${envelope.name}".`;
  }

  if (name === 'create_budget') {
    const budgetEUR = typeof input.budgetEUR === 'number' ? input.budgetEUR : parseFloat(input.budgetEUR);
    const newEnv: Envelope = {
      id:           generateId(),
      name:         input.name,
      category:     input.category,
      budgetEUR,
      period:       input.period ?? 'monthly',
      transactions: [],
    };
    data.envelopes.push(newEnv);
    await saveData(data);
    return `Created "${input.name}" budget: ${formatEUR(budgetEUR)}/${input.period}.`;
  }

  if (name === 'edit_budget') {
    const env = data.envelopes.find(e => e.name.toLowerCase() === input.name.toLowerCase());
    if (!env) return `Budget "${input.name}" not found.`;
    env.budgetEUR = typeof input.budgetEUR === 'number' ? input.budgetEUR : parseFloat(input.budgetEUR);
    if (input.period) env.period = input.period;
    await saveData(data);
    return `Updated "${env.name}" to ${formatEUR(env.budgetEUR)}/${env.period ?? 'monthly'}.`;
  }

  return 'Unknown tool.';
}

// ─── Message bubble ───────────────────────────────────────────────────────────
function Bubble({ msg }: { msg: DisplayMessage }) {
  const isUser = msg.role === 'user';
  const isSystem = msg.role === 'system';
  if (isSystem) {
    return (
      <View style={styles.systemRow}>
        <Text style={styles.systemTxt}>{msg.text}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.bubbleRow, isUser && styles.bubbleRowUser]}>
      {!isUser && (
        <View style={styles.aiAvatar}>
          <Text style={styles.aiAvatarTxt}>K</Text>
        </View>
      )}
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}>
        {msg.pending ? (
          <View style={styles.thinkingDots}>
            {[0, 1, 2].map(i => <View key={i} style={styles.dot} />)}
          </View>
        ) : (
          <Text style={[styles.bubbleTxt, isUser && styles.bubbleTxtUser]}>{msg.text}</Text>
        )}
      </View>
    </View>
  );
}

// ─── Confirmation banner ──────────────────────────────────────────────────────
function ConfirmBanner({
  action, onConfirm, onCancel,
}: { action: PendingAction; onConfirm: () => void; onCancel: () => void }) {
  return (
    <View style={styles.confirmBanner}>
      <Text style={styles.confirmTitle}>Confirm action</Text>
      <Text style={styles.confirmSummary}>{action.summary}</Text>
      <View style={styles.confirmBtns}>
        <TouchableOpacity style={styles.confirmCancel} onPress={onCancel}>
          <Text style={styles.confirmCancelTxt}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.confirmOk} onPress={onConfirm}>
          <Text style={styles.confirmOkTxt}>Confirm</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function AskKleanScreen() {
  const [appData,       setAppData]       = useState<AppData | null>(null);
  const [messages,      setMessages]      = useState<DisplayMessage[]>([]);
  const [apiMessages,   setApiMessages]   = useState<ApiMessage[]>([]);
  const [input,         setInput]         = useState('');
  const [loading,       setLoading]       = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const scrollRef = useRef<ScrollView>(null);

  useFocusEffect(useCallback(() => { loadData().then(setAppData); }, []));

  function scrollBottom() {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }

  function addDisplay(role: Role, text: string, pending = false): string {
    const id = generateId();
    setMessages(prev => [...prev, { id, role, text, pending }]);
    scrollBottom();
    return id;
  }

  function removePending(id: string) {
    setMessages(prev => prev.filter(m => m.id !== id));
  }

  // ─── Send user message ──────────────────────────────────────────────────
  async function send() {
    const text = input.trim();
    if (!text || loading || !appData) return;
    setInput('');

    // Display user bubble
    addDisplay('user', text);

    // Build API messages
    const userMsg: ApiMessage = { role: 'user', content: text };
    const nextApi = [...apiMessages, userMsg];
    setApiMessages(nextApi);

    setLoading(true);
    const thinkId = addDisplay('assistant', '', true);

    try {
      const context = buildContext(appData);
      const res = await callKlean(API_KEY, nextApi, context);

      removePending(thinkId);

      // Extract text content
      const textContent = res.content
        .filter((b: any) => b.type === 'text')
        .map((b: any) => b.text)
        .join('');

      // Append assistant turn to API history
      const assistantMsg: ApiMessage = { role: 'assistant', content: res.content };
      setApiMessages(prev => [...prev, assistantMsg]);

      if (res.stop_reason === 'tool_use') {
        // Find the tool use block
        const toolBlock = res.content.find((b: any) => b.type === 'tool_use');
        if (toolBlock) {
          // Show any text that came before the tool call
          if (textContent.trim()) addDisplay('assistant', textContent);

          const rate = appData.settings.exchangeRate;
          setPendingAction({
            toolUseId: toolBlock.id,
            toolName:  toolBlock.name,
            input:     toolBlock.input,
            summary:   actionSummary(toolBlock.name, toolBlock.input, rate),
          });
        }
      } else {
        // Regular text response
        if (textContent.trim()) addDisplay('assistant', textContent);
      }
    } catch (err: any) {
      removePending(thinkId);
      addDisplay('system', `⚠️ ${err.message ?? 'Something went wrong. Check your API key.'}`);
    } finally {
      setLoading(false);
    }
  }

  // ─── Confirm pending action ──────────────────────────────────────────────
  async function confirmAction() {
    if (!pendingAction || !appData) return;
    const action = pendingAction;
    setPendingAction(null);
    setLoading(true);

    try {
      const result = await executeTool(action.toolName, action.input);
      const refreshed = await loadData();
      setAppData(refreshed);

      const toolResultMsg: ApiMessage = {
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: action.toolUseId, content: result }],
      };
      const nextApi = [...apiMessages, toolResultMsg];
      setApiMessages(nextApi);

      const thinkId = addDisplay('assistant', '', true);
      const res = await callKlean(API_KEY, nextApi, buildContext(refreshed));
      removePending(thinkId);

      const textContent = res.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
      setApiMessages(prev => [...prev, { role: 'assistant', content: res.content }]);
      if (textContent.trim()) addDisplay('assistant', textContent);
    } catch (err: any) {
      addDisplay('system', `⚠️ ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  // ─── Cancel pending action ───────────────────────────────────────────────
  async function cancelAction() {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    setLoading(true);

    const cancelMsg: ApiMessage = {
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: action.toolUseId, content: 'User cancelled.' }],
    };
    const nextApi = [...apiMessages, cancelMsg];
    setApiMessages(nextApi);

    try {
      const res = await callKlean(API_KEY, nextApi, buildContext(appData!));
      const text = res.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
      setApiMessages(prev => [...prev, { role: 'assistant', content: res.content }]);
      if (text.trim()) addDisplay('assistant', text);
    } catch { /* silently ignore */ } finally {
      setLoading(false);
    }
  }

  // ─── Render ──────────────────────────────────────────────────────────────
  const showGreeting = messages.length === 0;

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        {/* ── Messages area ── */}
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={[styles.scrollContent, showGreeting && { justifyContent: 'flex-end' }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {showGreeting ? (
            <View style={styles.greetingWrap}>
              <Text style={styles.greetingLine}>We need to talk.</Text>
              <Text style={styles.greetingSub}>
                Tell me what you spent, or ask me to set up a budget.
              </Text>
            </View>
          ) : (
            messages.map(m => <Bubble key={m.id} msg={m} />)
          )}
        </ScrollView>

        {/* ── Confirm banner ── */}
        {pendingAction && (
          <ConfirmBanner
            action={pendingAction}
            onConfirm={confirmAction}
            onCancel={cancelAction}
          />
        )}

        {/* ── Input row ── */}
        <View style={styles.inputWrap}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Ask me anything…"
              placeholderTextColor="rgba(255,255,255,0.40)"
              multiline
              maxLength={400}
              returnKeyType="send"
              onSubmitEditing={send}
              blurOnSubmit={false}
            />
            {loading ? (
              <ActivityIndicator color="#fff" style={{ marginLeft: 12 }} />
            ) : (
              <TouchableOpacity
                style={[styles.sendBtn, !input.trim() && { opacity: 0.4 }]}
                onPress={send}
                disabled={!input.trim()}
                activeOpacity={0.8}
              >
                <Text style={styles.sendIcon}>↑</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Reset conversation */}
          {messages.length > 0 && (
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => {
                setMessages([]);
                setApiMessages([]);
                setPendingAction(null);
              }}
            >
              <Text style={styles.resetTxt}>Clear conversation</Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#47201C' },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop:        24,
    paddingBottom:     12,
    flexGrow:          1,
  },

  // Greeting
  greetingWrap: {
    paddingBottom: 28,
  },
  greetingLine: {
    fontSize:    38,
    fontFamily:  fonts.bold,
    color:       '#fff',
    letterSpacing: -0.5,
    marginBottom:  12,
  },
  greetingSub: {
    fontSize:  16,
    color:     'rgba(255,255,255,0.55)',
    lineHeight: 24,
  },

  // Bubbles
  bubbleRow: {
    flexDirection: 'row',
    alignItems:    'flex-end',
    marginBottom:  10,
  },
  bubbleRowUser: {
    justifyContent: 'flex-end',
  },
  aiAvatar: {
    width:           30,
    height:          30,
    borderRadius:    15,
    backgroundColor: 'rgba(255,255,255,0.20)',
    alignItems:      'center',
    justifyContent:  'center',
    marginRight:     8,
    marginBottom:    2,
  },
  aiAvatarTxt: {
    fontSize:   13,
    fontFamily: fonts.bold,
    color:      '#fff',
  },
  bubble: {
    maxWidth:     '75%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical:   10,
  },
  bubbleAI: {
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    backgroundColor: '#fff',
    borderBottomRightRadius: 4,
  },
  bubbleTxt:     { fontSize: 15, color: '#fff', lineHeight: 22 },
  bubbleTxtUser: { color: '#2C1206' },

  // Thinking dots
  thinkingDots: { flexDirection: 'row', gap: 5, paddingVertical: 4, paddingHorizontal: 2 },
  dot:          { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.55)' },

  // System messages
  systemRow: { alignItems: 'center', marginBottom: 10 },
  systemTxt: { fontSize: 12, color: 'rgba(255,255,255,0.45)', textAlign: 'center' },

  // Confirm banner
  confirmBanner: {
    margin:          12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius:    radius.lg,
    borderWidth:     1,
    borderColor:     'rgba(255,255,255,0.20)',
    padding:         16,
  },
  confirmTitle:   { fontSize: 11, fontFamily: fonts.semiBold, color: 'rgba(255,255,255,0.55)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 6 },
  confirmSummary: { fontSize: 15, color: '#fff', marginBottom: 14, lineHeight: 22 },
  confirmBtns:    { flexDirection: 'row', gap: 10 },
  confirmCancel:  { flex: 1, paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center' },
  confirmCancelTxt: { fontSize: 14, color: 'rgba(255,255,255,0.70)', fontFamily: fonts.medium },
  confirmOk:      { flex: 1, paddingVertical: 12, borderRadius: radius.pill, backgroundColor: '#fff', alignItems: 'center' },
  confirmOkTxt:   { fontSize: 14, color: '#47201C', fontFamily: fonts.bold },

  // Input
  inputWrap: { paddingHorizontal: 12, paddingBottom: 8, paddingTop: 6 },
  inputRow: {
    flexDirection:   'row',
    alignItems:      'flex-end',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius:    radius.pill,
    borderWidth:     1,
    borderColor:     'rgba(255,255,255,0.18)',
    paddingHorizontal: 16,
    paddingVertical:   8,
  },
  input: {
    flex:      1,
    fontSize:  15,
    color:     '#fff',
    maxHeight: 100,
    paddingVertical: 4,
  },
  sendBtn: {
    width:           36,
    height:          36,
    borderRadius:    18,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems:      'center',
    justifyContent:  'center',
    marginLeft:      10,
  },
  sendIcon: { fontSize: 18, color: '#fff', fontFamily: fonts.bold },

  resetBtn: { alignItems: 'center', paddingTop: 6 },
  resetTxt: { fontSize: 11, color: 'rgba(255,255,255,0.35)' },
});
