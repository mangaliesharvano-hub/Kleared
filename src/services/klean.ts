import { AppData } from '../types';
import { formatEUR, formatMXN } from '../utils/currency';

const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages';
const MODEL         = 'claude-opus-4-7';

export const API_KEY = process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY ?? '';

// ─── Tool definitions ─────────────────────────────────────────────────────────
export const KLEAN_TOOLS = [
  {
    name: 'add_expense',
    description: 'Add a new expense transaction to a budget envelope.',
    input_schema: {
      type: 'object',
      properties: {
        merchant: { type: 'string', description: 'Name of the merchant or place' },
        amount:   { type: 'number', description: 'Transaction amount (positive number)' },
        currency: { type: 'string', enum: ['EUR', 'MXN'] },
        account:  { type: 'string', enum: ['Wise', 'Cash'] },
        category: { type: 'string', description: 'Budget envelope name or category (e.g. Dining, Groceries)' },
        note:     { type: 'string', description: 'Optional note about the expense' },
      },
      required: ['merchant', 'amount', 'currency', 'account', 'category'],
    },
  },
  {
    name: 'create_budget',
    description: 'Create a new budget envelope with a spending limit.',
    input_schema: {
      type: 'object',
      properties: {
        name:      { type: 'string', description: 'Name for the budget' },
        category:  { type: 'string', description: 'Category (e.g. Groceries, Dining, Transport)' },
        budgetEUR: { type: 'number', description: 'Budget limit in EUR' },
        period:    { type: 'string', enum: ['daily', 'weekly', 'monthly'] },
      },
      required: ['name', 'category', 'budgetEUR', 'period'],
    },
  },
  {
    name: 'edit_budget',
    description: 'Change the amount or period of an existing budget envelope.',
    input_schema: {
      type: 'object',
      properties: {
        name:      { type: 'string', description: 'Exact name of the budget to edit' },
        budgetEUR: { type: 'number', description: 'New budget amount in EUR' },
        period:    { type: 'string', enum: ['daily', 'weekly', 'monthly'], description: 'New period (optional)' },
      },
      required: ['name', 'budgetEUR'],
    },
  },
];

// ─── Build context block (dynamic, not cached) ────────────────────────────────
export function buildContext(data: AppData): string {
  const rate = data.settings.exchangeRate;

  const budgets = data.envelopes.map(e => {
    const spent = e.transactions.reduce((s, t) =>
      s + (t.currency === 'MXN' ? t.amount / rate : t.amount), 0);
    return `  • ${e.name} (${e.category ?? '—'}): ${formatEUR(e.budgetEUR)} ${e.period ?? 'monthly'} budget, ${formatEUR(spent)} spent`;
  }).join('\n') || '  (none yet)';

  const recent = [...data.envelopes]
    .flatMap(e => e.transactions.map(t => ({ ...t, envName: e.name })))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5)
    .map(t => `  • ${t.store ?? t.note ?? '—'} — ${t.currency === 'MXN' ? formatMXN(t.amount) : formatEUR(t.amount)} (${t.account}, ${t.envName})`)
    .join('\n') || '  (none)';

  const income = data.income.reduce((s, i) => s + i.amountEUR, 0);
  const funds  = data.savingsPots.reduce((s, p) => s + p.amountEUR, 0);

  return [
    `Exchange rate: 1 EUR = ${rate} MXN`,
    `Monthly income: ${formatEUR(income)}`,
    `Allocated to funds/savings: ${formatEUR(funds)}`,
    `Available (income − funds): ${formatEUR(Math.max(0, income - funds))}`,
    `\nBudget envelopes:\n${budgets}`,
    `\nRecent expenses:\n${recent}`,
  ].join('\n');
}

// ─── Static system prompt (cached) ───────────────────────────────────────────
export const SYSTEM_STATIC = `You are Klean, a concise and friendly personal finance assistant embedded in a mobile app.

You help the user:
1. Log expenses ("I spent X at Y from Wise/Cash")
2. Create or edit budget envelopes
3. Answer questions about their finances

TOOLS
- Use add_expense when the user mentions spending money.
- Use create_budget when the user wants a new budget.
- Use edit_budget when the user wants to change an existing budget amount or period.
- For questions, answer directly without a tool.

RULES
- Infer the category from the merchant when not stated (e.g. restaurant → Dining, supermarket → Groceries).
- If account (Wise/Cash) is unclear, ask before calling add_expense.
- Always confirm the action in 1–2 sentences after a tool call.
- Be brief. No bullet lists for simple answers.
- Always show amounts in both EUR and MXN when relevant.`;

// ─── Call the Anthropic API ───────────────────────────────────────────────────
export interface ApiMessage {
  role: 'user' | 'assistant';
  content: any;
}

export interface KleanApiResponse {
  content:     any[];
  stop_reason: string;
  usage:       { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number };
}

export async function callKlean(
  apiKey:   string,
  messages: ApiMessage[],
  context:  string,
): Promise<KleanApiResponse> {
  const body = {
    model: MODEL,
    max_tokens: 1024,
    thinking: { type: 'adaptive' },
    system: [
      // Static part — cached (min ~1024 tokens for caching to activate, so this may not always cache on short prompts)
      {
        type: 'text',
        text: SYSTEM_STATIC,
        cache_control: { type: 'ephemeral' },
      },
      // Dynamic context — not cached (changes each call)
      {
        type: 'text',
        text: `\nCURRENT USER DATA:\n${context}`,
      },
    ],
    tools:    KLEAN_TOOLS,
    messages,
  };

  const res = await fetch(ANTHROPIC_API, {
    method:  'POST',
    headers: {
      'x-api-key':         apiKey,
      'anthropic-version': '2023-06-01',
      'content-type':      'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = (err as any)?.error?.message ?? `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return res.json() as Promise<KleanApiResponse>;
}
