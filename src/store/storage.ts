import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppData, Account } from '../types';
import { DEFAULT_DATA } from '../constants/defaultData';

const APP_DATA_KEY = '@financeapp_data';

// One-time migration from the old hardcoded wise/cash fields to the accounts array.
function migrate(data: AppData): AppData {
  const s = data.settings;
  if (s.accounts !== undefined) return data; // already migrated

  const accounts: Account[] = [];
  const open = s.openAccounts ?? [];
  const hasWise = open.includes('wise') || s.wiseBalanceEUR !== undefined;
  const hasCash = open.includes('cash') || s.cashBalanceMXN !== undefined;

  if (hasWise) {
    accounts.push({
      id: 'acc-wise',
      name:      s.wiseName     ?? 'Wise',
      type:      s.wiseType     ?? 'Personal',
      currency:  'EUR',
      balance:   s.wiseBalanceEUR ?? 0,
      cardColor: s.wiseCardColor ?? 'ember',
    });
  }
  if (hasCash) {
    accounts.push({
      id: 'acc-cash',
      name:      s.cashName     ?? 'Cash',
      type:      s.cashType     ?? 'Cash',
      currency:  'MXN',
      balance:   s.cashBalanceMXN ?? 0,
      cardColor: s.cashCardColor ?? 'forest',
    });
  }

  return { ...data, settings: { ...s, accounts } };
}

export async function loadData(): Promise<AppData> {
  try {
    const json = await AsyncStorage.getItem(APP_DATA_KEY);
    if (json) return migrate(JSON.parse(json) as AppData);
  } catch (e) {
    console.warn('Failed to load data from storage', e);
  }
  return DEFAULT_DATA;
}

export async function saveData(data: AppData): Promise<void> {
  try {
    await AsyncStorage.setItem(APP_DATA_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Failed to save data to storage', e);
  }
}

export async function clearData(): Promise<void> {
  try {
    await AsyncStorage.removeItem(APP_DATA_KEY);
  } catch (e) {
    console.warn('Failed to clear data from storage', e);
  }
}
