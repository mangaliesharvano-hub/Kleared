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

`ScrollContext` (`src/context/ScrollContext.tsx`) provides a shared `scrollY: Animated.Value` via `useScrollY()`. The tab bar reads this to collapse on scroll — pass the animated scroll event from any screen's `ScrollView`/`SectionList` to keep it in sync.

### Screen Responsibilities
- **DashboardScreen** — account card carousel, envelope budget overview, recent transactions, quick-add expense, Settings slide-in
- **AskKleanScreen** — chat UI for the AI assistant
- **FundsScreen** — manages both `fixedExpensesEUR`/`fixedExpensesMXN` (recurring bills) and `savingsPots` (savings targets); these are displayed in separate sections within the same screen
- **EnvelopesScreen** — full CRUD for envelopes and their transactions; swipe-to-delete transactions via `SwipeableRow`
- **SettingsScreen** — exchange rate, owner names, account management, budget start day; uses `EditFieldScreen` for individual field edits
- **ColorPickerScreen** — account card color picker (rendered as an `InlineSlide`)
- **EditFieldScreen** — generic single-field editor for `AppSettings` string/number fields; reads/writes via `fieldKey` prop against `AppSettings`

### Data Layer
All persistent state lives in a single `AppData` object (see `src/types/index.ts`) serialized to AsyncStorage. There is no server or database. Screens call `loadData()` / `saveData()` from `src/store/storage.ts` directly. `clearData()` removes the key entirely (resets to first-launch state). `DEFAULT_DATA` in `src/constants/defaultData.ts` seeds first-launch state.

`loadData()` runs a one-time migration from legacy hardcoded `wise`/`cash` fields to the `settings.accounts` array — do not remove the legacy fields from `AppSettings` until migration can be confirmed complete for all users.

When a transaction is added or removed, call `adjustBalance()` from `src/utils/balance.ts` to keep the matching `Account.balance` in sync — it mutates nothing, returning an updated `AppSettings`. It finds the account by `tx.account === Account.name` and converts the transaction amount to the account's native currency using the exchange rate.

Use `generateId()` from `src/utils/id.ts` for all new entity IDs.

### Core Data Models (`src/types/index.ts`)
- `Account` — user-created payment account with `name`, `type` (Daily/Personal/Business/Cash/Savings/Other), `currency` (EUR/MXN), `balance` (always in native currency), and `cardColor` (CARD_PALETTE id such as `'ember'`, `'ocean'`)
- `Transaction` — expense entry with amount, currency (EUR/MXN), note, date, store, and `account` (matches `Account.name` for balance tracking)
- `Envelope` — budget container with period (daily/weekly/monthly), budgetEUR, and embedded transactions
- `FixedExpense` — recurring expenses stored in two parallel arrays: `fixedExpensesEUR` and `fixedExpensesMXN` on `AppData`. Despite the field name `amountEUR`, MXN fixed expenses store their MXN amount there too — the `currency` field is the source of truth for denomination
- `Income` — monthly income entries per account
- `SavingsPot` — savings/investment targets with destination and type
- `AppSettings` — exchange rate, owner names, avatar color, `budgetStartDay` (1–28), `currentMonth` (active budget period string e.g. `"2026-05"`), `dashboardPots` (pinned SavingsPot IDs), `accounts` array. Legacy fields (`wiseBalanceEUR`, `cashBalanceMXN`, `wiseName`, etc.) exist only for the one-time migration in `storage.ts` and must not be used for new code.
- `AppData` — root wrapper: `settings`, `income`, `fixedExpensesEUR`, `fixedExpensesMXN`, `envelopes`, `savingsPots`

### Shared Utilities
- `src/utils/balance.ts` — `adjustBalance(settings, tx, 'add'|'remove')`: pure balance update
- `src/utils/currency.ts` — `formatEUR`, `formatMXN`, `toMXN(eur, rate)`
- `src/utils/period.ts` — `periodStart(period)`: returns start-of-day/week/month `Date`; `addDays(date, n)`
- `src/utils/text.ts` — `getInitials(name)`: extracts 1–2 initials for avatar display
- `src/utils/id.ts` — `generateId()`: use for all new entity IDs
- `src/constants/envelopes.ts` — `CATEGORIES` string array, `PERIODS` array, `Period` type (`'daily'|'weekly'|'monthly'`)

### Ask Klean AI Service (`src/services/klean.ts`)
Integrates with the Anthropic Claude API (model: `claude-opus-4-7`). Uses tool calling with three tools: `add_expense`, `create_budget`, `edit_budget`. The static system prompt is prompt-cached (`cache_control: { type: "ephemeral" }`); dynamic context (budgets, recent transactions, income, exchange rate) is injected uncached per message. Extended thinking is enabled (`"type": "adaptive"`). The API key is read from `EXPO_PUBLIC_ANTHROPIC_API_KEY`.

### Multi-Currency
EUR is the primary currency; MXN is secondary. Exchange rate is user-configurable in AppSettings. Utilities in `src/utils/currency.ts` handle formatting and conversion. `toMXN(eur, rate)` converts; `formatEUR` / `formatMXN` format for display.

### Styling
No stylesheet library — all styles are inline React Native `StyleSheet` objects. Theme tokens (colors, fonts, spacing, radius, type scale, shadows) live in `src/theme.ts`. Design follows a dark glassmorphic aesthetic: `BlobBackground` renders animated gradient blobs behind all screens; `GlassCard` is the primary surface.

Account card colors are driven by `CARD_PALETTE` defined in `src/screens/DashboardScreen.tsx` — each palette entry has an `id` (stored as `Account.cardColor`), `spot` gradient (top-left glow), and `tint` gradient (full-card wash).

Two modal form patterns exist: `FormSheet` (iOS pageSheet-style modal with `ScreenHeader`) and the slide-based `SlideModal`/`InlineSlide` primitives. `SwipeableRow` wraps list items to reveal a delete action on left-swipe. `DateStepPicker` is a compact date control used inside forms. `DeleteLink` is a plain destructive text button used at the bottom of edit forms.
