# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # Start Expo dev server
npm run android    # Run on Android emulator/device
npm run ios        # Run on iOS simulator/device
npm run web        # Run in browser
npx tsc --noEmit   # Type-check (no test runner or lint script configured)
```

Set `EXPO_PUBLIC_ANTHROPIC_API_KEY` in a `.env` file or your shell before running for Ask Klean to work.

## Architecture

### Stack
React Native with Expo (new architecture enabled), TypeScript strict mode. No state management library — all data flows through AsyncStorage keyed at `@financeapp_data`.

### Navigation
`src/navigation/TabNavigator.tsx` — custom animated bottom tab bar with 3 tabs: **Dashboard**, **Ask Klean**, **Funds**. Root (`App.tsx`) wraps everything in `SafeAreaProvider`, `ScrollProvider`, and `NavigationContainer`. Screens beyond the 3 main tabs (Envelopes, Fixed, Savings, Settings, etc.) are pushed as slide overlays within each tab screen — not as stack navigator screens.

Two slide overlay primitives in `src/components/SlideScreen.tsx`:
- `SlideModal` — wraps content in a `Modal`, floats above everything including the tab bar; used for top-level overlays (e.g. Settings from Dashboard)
- `InlineSlide` — absolute-positioned overlay rendered inside an already-open `SlideModal`, for nested drill-downs

### Data Layer
All persistent state lives in a single `AppData` object (see `src/types/index.ts`) serialized to AsyncStorage. There is no server or database. Screens call `loadData()` / `saveData()` from `src/store/storage.ts` directly. `DEFAULT_DATA` in `src/constants/defaultData.ts` seeds first-launch state.

When a transaction is added or removed, call `adjustBalance()` from `src/utils/balance.ts` to keep `settings.wiseBalanceEUR` / `settings.cashBalanceMXN` in sync — it mutates nothing, returning an updated `AppSettings`.

### Core Data Models (`src/types/index.ts`)
- `Transaction` — expense entry with amount, currency (EUR/MXN), note, date, store, account (Wise/Cash)
- `Envelope` — budget container with period (daily/weekly/monthly), budgetEUR, and embedded transactions
- `FixedExpense` — recurring expenses; despite the field name `amountEUR`, MXN fixed expenses store their MXN amount there too — the `currency` field is the source of truth for denomination
- `Income` — monthly income entries per account
- `SavingsPot` — savings/investment targets with destination and type
- `AppSettings` — exchange rate, owner names, avatar color, `budgetStartDay` (1–28), `currentMonth` (active budget period string e.g. `"2026-05"`), `dashboardPots` (pinned SavingsPot IDs), account balances and card metadata
- `AppData` — root wrapper for all of the above

### Ask Klean AI Service (`src/services/klean.ts`)
Integrates with the Anthropic Claude API (model: `claude-opus-4-7`). Uses tool calling with three tools: `add_expense`, `create_budget`, `edit_budget`. The static system prompt is prompt-cached (`cache_control: { type: "ephemeral" }`); dynamic context (budgets, recent transactions, income, exchange rate) is injected uncached per message. Extended thinking is enabled (`"type": "adaptive"`). The API key is read from `EXPO_PUBLIC_ANTHROPIC_API_KEY`.

### Multi-Currency
EUR is the primary currency; MXN is secondary. Exchange rate is user-configurable in AppSettings. Utilities in `src/utils/currency.ts` handle formatting and conversion. `toMXN(eur, rate)` converts; `formatEUR` / `formatMXN` format for display.

### Styling
No stylesheet library — all styles are inline React Native `StyleSheet` objects. Theme tokens (colors, fonts, spacing, radius, type scale, shadows) live in `src/theme.ts`. Design follows a dark glassmorphic aesthetic: `BlobBackground` renders animated gradient blobs behind all screens; `GlassCard` is the primary surface. Two modal form patterns exist: `FormSheet` (iOS pageSheet-style modal with `ScreenHeader`) and the slide-based `SlideModal`/`InlineSlide` primitives.
