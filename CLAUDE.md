# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # Start Expo dev server
npm run android    # Run on Android emulator/device
npm run ios        # Run on iOS simulator/device
npm run web        # Run in browser
```

No test runner is configured. There is no lint script; TypeScript strict mode via `tsc --noEmit` can be used for type checking.

## Architecture

### Stack
React Native with Expo (new architecture enabled), TypeScript strict mode. No state management library — all data flows through AsyncStorage keyed at `@financeapp_data`.

### Navigation
`src/navigation/TabNavigator.tsx` — custom animated bottom tab bar with 3 tabs: **Dashboard**, **Ask Klean**, **Funds**. Root (`App.tsx`) wraps everything in `SafeAreaProvider`, `ScrollProvider`, and `NavigationContainer`. Screens beyond the 3 main tabs (Envelopes, Fixed, Savings, Settings, etc.) are pushed as stack screens within each tab.

### Data Layer
All persistent state lives in a single `AppData` object (see `src/types/index.ts`) serialized to AsyncStorage. There is no server or database. Screens call `loadData()` / `saveData()` directly — no global store or context beyond `ScrollContext` (which carries shared animated scroll values for the parallax blob background).

### Core Data Models (`src/types/index.ts`)
- `Transaction` — expense entry with amount, currency (EUR/MXN), store, date, account (Wise/Cash)
- `Envelope` — budget container with period (daily/weekly/monthly), budgetEUR, and embedded transactions
- `FixedExpense` — recurring expenses tracked in EUR and MXN separately
- `Income` — monthly income entries per account
- `SavingsPot` — savings/investment targets with destination and type
- `AppSettings` — exchange rate, owner names, avatar color, budget start day, dashboard pot IDs
- `AppData` — root wrapper for all of the above

### Ask Klean AI Service (`src/services/klean.ts`)
Integrates with the Anthropic Claude API (model: `claude-opus-4-7`). Uses tool calling with three tools: `add_expense`, `create_budget`, `edit_budget`. The system prompt uses prompt caching (`cache_control: { type: "ephemeral" }`). The API key is read from `EXPO_PUBLIC_ANTHROPIC_API_KEY`. Dynamic context (current budgets, recent transactions, income, exchange rate) is injected per message. Extended thinking is enabled.

### Multi-Currency
EUR is the primary currency; MXN is secondary. Exchange rate is user-configurable in AppSettings. Utilities in `src/utils/currency.ts` handle formatting and conversion.

### Styling
No stylesheet library — all styles are inline React Native `StyleSheet` objects. The design uses a warm peach/glassmorphic aesthetic defined via a shared theme object (colors, spacing, radii, typography tokens). `BlobBackground` renders animated gradient blobs behind all screens. `GlassCard` is the primary surface component.
