import { AppData } from '../types';

export const DEFAULT_DATA: AppData = {
  settings: {
    exchangeRate:    20.20,
    currentMonth:    '2026-05',
    ownerName:       'Sharvano Mangalie',
    displayName:     'Mangalie Family',
    avatarColor:     '#C0581A',
    wiseBalanceEUR:  0,
    cashBalanceMXN:  0,
    dashboardPots:   [],
  },

  income: [
    { id: 'inc-1', name: 'BZ Salary', amountEUR: 6880, account: 'ABN' },
  ],

  fixedExpensesEUR: [
    { id: 'fix-eur-1', name: 'Spotify', amountEUR: 21.99, currency: 'EUR', account: 'ASN' },
    { id: 'fix-eur-2', name: 'Netflix International', amountEUR: 15.99, currency: 'EUR', account: 'ASN' },
    { id: 'fix-eur-3', name: 'CZ Zorgverzekeraar', amountEUR: 475.00, currency: 'EUR', account: 'ASN' },
  ],

  fixedExpensesMXN: [
    { id: 'fix-mxn-1', name: 'TotalPlay Internet', amountEUR: 76.24, currency: 'MXN', account: 'Wise' },
    { id: 'fix-mxn-2', name: 'Bebbia Rotoplas', amountEUR: 18.27, currency: 'MXN', account: 'Cash' },
    { id: 'fix-mxn-3', name: 'Cleaning Lady', amountEUR: 99.01, currency: 'MXN', account: 'Cash' },
  ],

  envelopes: [
    { id: 'env-1', name: 'Groceries', budgetEUR: 396.04, transactions: [] },
    { id: 'env-2', name: 'Fun', budgetEUR: 346.53, transactions: [] },
    { id: 'env-3', name: 'Transport', budgetEUR: 173.27, transactions: [] },
  ],

  savingsPots: [
    { id: 'sav-1', name: 'SaxoBank — ETF (joint)', amountEUR: 1400, destination: 'ABN → SaxoBank', type: 'investment' },
    { id: 'sav-2', name: 'ING — Sharvano Allowance', amountEUR: 1000, destination: 'ABN → ING', type: 'savings' },
    { id: 'sav-3', name: 'Pension — Sharvano', amountEUR: 530, destination: 'ABN → ING', type: 'savings' },
    { id: 'sav-4', name: 'ABN — Shelby Personal', amountEUR: 1000, destination: 'ABN', type: 'savings' },
    { id: 'sav-5', name: 'ASN — Vacation Pot', amountEUR: 200, destination: 'ABN → ASN', type: 'savings' },
    { id: 'sav-6', name: 'ASN — Vrij Spaargeld', amountEUR: 200, destination: 'ABN → ASN', type: 'savings' },
    { id: 'sav-7', name: 'ASN — Emergency Fund', amountEUR: 100, destination: 'ABN → ASN', type: 'savings' },
    { id: 'sav-8', name: 'ASN — Misc. (Furniture, Household)', amountEUR: 200, destination: 'ABN → ASN', type: 'savings' },
    { id: 'sav-9', name: 'ASN — Cash Reserve', amountEUR: 155, destination: 'ABN → ASN', type: 'savings' },
  ],
};
