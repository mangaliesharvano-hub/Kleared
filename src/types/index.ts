export interface Account {
  id: string;
  name: string;
  type: string;           // 'Daily' | 'Personal' | 'Business' | 'Cash' | 'Savings' | 'Other'
  currency: 'EUR' | 'MXN';
  balance: number;        // always in native currency
  cardColor: string;      // CARD_PALETTE id (e.g. 'ember', 'ocean')
}

export interface Transaction {
  id: string;
  amount: number;
  currency: 'EUR' | 'MXN';
  note: string;
  date: string; // ISO date string
  store?: string;
  account?: string; // account name — matches Account.name for balance tracking
}

export interface Envelope {
  id: string;
  name: string;
  category?: string;
  period?: 'daily' | 'weekly' | 'monthly';
  budgetEUR: number;
  transactions: Transaction[];
}

export interface FixedExpense {
  id: string;
  name: string;
  amountEUR: number;
  currency: 'EUR' | 'MXN';
  account: string;
}

export interface Income {
  id: string;
  name: string;
  amountEUR: number;
  account: string;
}

export interface SavingsPot {
  id: string;
  name: string;
  amountEUR: number;
  currency?: 'EUR' | 'MXN';
  destination: string;
  type: 'investment' | 'savings';
}

export interface AppSettings {
  exchangeRate: number;
  currentMonth: string;
  ownerName: string;
  displayName: string;
  avatarColor: string;
  accounts?: Account[];
  dashboardPots?: string[];
  budgetStartDay?: number;

  // ── Legacy fields kept for one-time migration only ──────────────────────────
  wiseBalanceEUR?: number;
  cashBalanceMXN?: number;
  wiseName?: string;
  cashName?: string;
  wiseType?: string;
  cashType?: string;
  wiseCardColor?: string;
  cashCardColor?: string;
  openAccounts?: Array<'wise' | 'cash'>;
  wiseMonthlyEUR?: number;
  cashMonthlyMXN?: number;
}

export interface AppData {
  settings: AppSettings;
  income: Income[];
  fixedExpensesEUR: FixedExpense[];
  fixedExpensesMXN: FixedExpense[];
  envelopes: Envelope[];
  savingsPots: SavingsPot[];
}
