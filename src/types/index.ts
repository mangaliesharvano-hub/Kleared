export interface Transaction {
  id: string;
  amount: number;
  currency: 'EUR' | 'MXN';
  note: string;
  date: string; // ISO date string
  store?: string;
  account?: 'Wise' | 'Cash';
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
  exchangeRate: number;   // EUR to MXN
  currentMonth: string;   // e.g. "2026-05"
  ownerName: string;      // e.g. "Sharvano Mangalie"
  displayName: string;    // e.g. "Mangalie Family"
  avatarColor: string;    // hex background colour for avatar circle
  wiseBalanceEUR?: number;
  cashBalanceMXN?: number;
  dashboardPots?: string[]; // savingsPot IDs pinned as account cards
  wiseName?: string;
  cashName?: string;
  wiseType?: string;
  cashType?: string;
  wiseCardColor?: string;
  cashCardColor?: string;
  wiseMonthlyEUR?: number;
  cashMonthlyMXN?: number;
  budgetStartDay?: number;  // day-of-month the budget period begins (1–28)
}

export interface AppData {
  settings: AppSettings;
  income: Income[];
  fixedExpensesEUR: FixedExpense[];
  fixedExpensesMXN: FixedExpense[];
  envelopes: Envelope[];
  savingsPots: SavingsPot[];
}
