import { AppSettings, Transaction } from '../types';

export function adjustBalance(
  settings: AppSettings,
  tx: Pick<Transaction, 'account' | 'amount' | 'currency'>,
  op: 'add' | 'remove',
): AppSettings {
  const rate     = settings.exchangeRate;
  const sign     = op === 'add' ? -1 : 1; // adding expense deducts; removing restores
  const accounts = settings.accounts ?? [];
  const idx      = accounts.findIndex(a => a.name === tx.account);
  if (idx === -1) return settings;

  const acc   = accounts[idx];
  const delta = acc.currency === 'EUR'
    ? (tx.currency === 'MXN' ? tx.amount / rate : tx.amount)
    : (tx.currency === 'EUR' ? tx.amount * rate  : tx.amount);

  const updated = accounts.map((a, i) =>
    i === idx ? { ...a, balance: a.balance + sign * delta } : a
  );
  return { ...settings, accounts: updated };
}
