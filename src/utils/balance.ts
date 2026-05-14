import { AppSettings, Transaction } from '../types';

export function adjustBalance(
  settings: AppSettings,
  tx: Pick<Transaction, 'account' | 'amount' | 'currency'>,
  op: 'add' | 'remove',
): AppSettings {
  const rate = settings.exchangeRate;
  const sign = op === 'add' ? -1 : 1; // add expense deducts, remove restores

  if (tx.account === 'Wise') {
    const eur = tx.currency === 'MXN' ? tx.amount / rate : tx.amount;
    return { ...settings, wiseBalanceEUR: (settings.wiseBalanceEUR ?? 0) + sign * eur };
  }
  if (tx.account === 'Cash') {
    const mxn = tx.currency === 'EUR' ? tx.amount * rate : tx.amount;
    return { ...settings, cashBalanceMXN: (settings.cashBalanceMXN ?? 0) + sign * mxn };
  }
  return settings;
}
