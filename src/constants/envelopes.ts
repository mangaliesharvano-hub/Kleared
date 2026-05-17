export const CATEGORIES = [
  'Groceries', 'Dining', 'Transport', 'Fun', 'Health',
  'Shopping', 'Home', 'Personal', 'Education', 'Travel',
  'Kids', 'Gifts', 'Subscriptions', 'Other',
] as const;

export const PERIODS = [
  { key: 'daily',   label: 'Daily' },
  { key: 'weekly',  label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
] as const;

export type Period = 'daily' | 'weekly' | 'monthly';
