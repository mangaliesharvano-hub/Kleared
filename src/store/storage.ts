import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppData } from '../types';
import { DEFAULT_DATA } from '../constants/defaultData';

const APP_DATA_KEY = '@financeapp_data';

export async function loadData(): Promise<AppData> {
  try {
    const json = await AsyncStorage.getItem(APP_DATA_KEY);
    if (json) return JSON.parse(json) as AppData;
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
