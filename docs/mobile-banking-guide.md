# Mobile Banking Guide — Handoff to Expo Project

This document explains everything the mobile app needs to rebuild the web Banking feature.
It pairs with `docs/mobile-canvas-guide.md` (Profiles canvas) and `PROFILE_ISOLATION.md`
(profile rules). Share this file plus the listed source files (via the project ZIP download)
with the mobile team.

---

## 1. What the Banking page is

Web route: `/banking`, file `src/pages/Banking.jsx`.

Five sections shown as pill-style tabs across the top (same `PageTabs` component as other pages):

| Tab | What it shows | Built by |
|---|---|---|
| Spending | Spending chart + category donut + filtered transaction table | `SpendingChartCard`, `CategoryBreakdownDonut`, `FilteredTransactionsTable` |
| Transactions | Full transaction list with filters, review dialog, CSV import | `TransactionsTab` (+ filter panel, account cards, date range selector, review dialog, CSV mapper, statement processor) |
| Rules | Auto-categorization rules list | `RulesTab` |
| Recurring | Placeholder ("coming soon") — no logic yet | inline card |
| Accounts | Account table, account wizard, edit sheet | `AccountsTable`, `AccountWizard`, `AccountCreationDialog`, `EditAccountSheet` |

Top-right actions on the page: a sync/refresh button (`handleSyncAll`) and a "Link Account"
button that opens `PlaidLinkModal`.

Two detail pages branch off it:
- `src/pages/AccountDetail.jsx` — tap one account → ledger, charts, insights.
- `src/pages/ConnectionDetail.jsx` — tap a Plaid connection → connection detail.

---

## 2. Exact file list to copy to the mobile project

Copy these files into the mobile repo. Paths are relative to `src/`.

### Pages (3)
- `pages/Banking.jsx`
- `pages/AccountDetail.jsx`
- `pages/ConnectionDetail.jsx`

### Components — copy the WHOLE folder (22 files, interdependent; partial copies break)
`components/banking/`:
- `AccountsTable.jsx`
- `AccountWallet.jsx`
- `AccountWizard.jsx`
- `AccountCreationDialog.jsx`
- `AccountNamePicker.jsx`
- `AccountOverviewCard.jsx`
- `EditAccountSheet.jsx`
- `FilteredTransactionsTable.jsx`
- `TransactionsTab.jsx`
- `TransactionReviewDialog.jsx`
- `TransactionFilterPanel.jsx`
- `TransactionAccountCards.jsx`
- `TransactionDateRangeSelector.jsx`
- `PlaidLinkModal.jsx`
- `StatementProcessor.jsx`
- `CsvColumnMapper.jsx`
- `RulesTab.jsx`
- `SpendingChartCard.jsx`
- `CategoryBreakdownDonut.jsx`
- `accountSortUtils.jsx`
- `plaidSampleData.js`
- (`image.png` is a stray asset — can skip)

### API / data layer (7 files in `api/`)
- `transactionService.js` — **the ONLY allowed way** to post transactions and edit journal
  entries. The database enforces this with a trigger: calling
  `supabase.from('transactions').update({ status })` directly will be rejected. Uses RPCs
  `rpc_post_transaction` and `update_journal_entry`. Mobile must use this service too.
- `chartOfAccounts.js` — account templates library, `getUserChartOfAccounts(profileId)`
  (RPC `get_profile_chart_of_accounts`), account activation/creation, display names,
  icon/color updates, deletion rules.
- `transferMatching.js` — matches transfers between accounts during import.
- `accountDetection.js` — detects account types from imported data.
- `duplicateDetection.js` — detects duplicate transactions on import.
- `csvMappingConfigs.js` — saved CSV column-mapping presets.
- `transactionRules.js` — rule engine for auto-categorization.
- `transactionSplits.js` — split transactions (see `docs/split-transaction-proposal.md`).

### Hook
- `components/hooks/useAllAccounts.jsx` — the single source of accounts. React Query hook;
  its cache keys include the profile id. Used by Banking, AccountDetail, and more.

### Utils (3 files in `utils/`)
- `accountCascade.js`
- `accountTypeLabels.js`
- `accountWizardConfig.js`

### Shared foundation (mobile likely already has equivalents — verify, don't duplicate blindly)
- `api/supabaseClient.js` and `api/firstsavvyClient.js` — the shared database client.
  `firstsavvyClient` also exposes a `.entities` helper used for Categories and Contacts.
  Mobile must create its own client with its own keys — **never share the `.env` file**.
- `contexts/ProfileContext.jsx` and `contexts/AuthContext.jsx` — banking reads
  `activeProfile` from ProfileContext. **The mobile profile system must exist first**, or
  the banking page will show nothing (every query filters by `activeProfile.id`).
- `components/common/ParentAccountDropdown.jsx` — used by the account creation dialog.
- `hooks/useHouseholdPeople.jsx` — used by the account creation dialog (assign account to a person).

### UI dependency notes for mobile
The web components use shadcn/ui primitives (`Card`, `Tabs`, `Dialog`, `Sheet`, `Select`,
`DropdownMenu`, `Checkbox`, `Input`, `Label`, `Button`), `lucide-react` icons, `sonner`
toasts, `date-fns`, and `@tanstack/react-query`. On Expo, rebuild these with native
equivalents (e.g. react-native-paper / tamagui dialogs and sheets, expo-router Tabs,
react-query is fine as-is). The React Query cache keys are the contract to keep identical
(see section 5).

---

## 3. Data isolation — the most important rule

- Every banking query filters by `activeProfile.id` (from ProfileContext). Example from
  `Banking.jsx`:
  `firstsavvy.from('transactions').select('*').eq('profile_id', profileIdToUse)...`
- The sync/refresh refetches these named query groups, each including the profile id:
  `activeAccounts`, `user-chart-of-accounts`, `chart-accounts`, `transactions`,
  `fullPendingTransactions`, `fullPostedTransactions`, `fullExcludedTransactions`.
  **Mobile must use identical query-key names** so refresh behavior matches and future
  sync features work.
- Row-level security on the shared database already scopes rows by membership — no extra
  setup needed; just always pass the active profile id.

## 4. Page behavior details worth mirroring

- Tab selection syncs with the URL on web (`?tab=transactions`). On mobile, tab state can
  just be local state (or a route param in Expo Router) — no persistence needed.
- Dashboard can deep-link into Banking with `?tab=transactions&date=YYYY-MM&account=...`
  (from chart clicks). On mobile, pass these as route params.
- Switching profile dispatches a `profileSwitched` event that invalidates ALL React Query
  caches. Mobile must clear/refetch its banking caches when the active profile changes.
- Spending tab: clicking a chart point or a donut segment filters the table below it
  (date + account + type=expense) without navigating away.
- "Accounts" on the Spending tab are filtered to real money accounts only:
  asset-class checking/savings + credit cards (see the filter in `Banking.jsx`).
- Recurring tab is a placeholder on web — safe to stub on mobile too.

## 5. Plaid — needs a native rewrite (do not copy the web flow)

- `PlaidLinkModal` on web opens the Plaid Link **browser popup**. This does not transfer
  to React Native.
- Mobile must use the **native Plaid Link SDK** (`react-native-plaid-link-sdk`). Budget
  this as its own task; it needs Plaid public keys/link tokens obtained server-side.
- After linking, the rest (account detection, duplicate detection, transfer matching,
  transaction service) works unchanged — it is plain JS against the shared database.
- `ConnectionDetail.jsx` shows the per-connection status/sync — it reads the same data,
  so it ports with minimal changes once linking exists.

## 6. Suggested build order for mobile

1. Profile system (activeProfile) — already covered by the canvas guide work; prerequisite.
2. React Query + shared Supabase client with the same query-key names.
3. Data layer files (transactionService, chartOfAccounts, rules, splits, detection, CSV).
4. Accounts tab (AccountsTable + wizard) — simplest read/write loop.
5. Transactions tab (list → filters → review dialog → posting via transactionService).
6. Spending tab (charts + donut + filtered table).
7. Rules tab.
8. Native Plaid Link (its own task).
9. AccountDetail / ConnectionDetail pages.

## 7. Gotchas

- Do NOT bypass `transactionService.js` for status changes or journal edits — the database
  trigger will reject direct updates, by design (audit trail integrity).
- `chartOfAccounts.js` is large (600+ lines) and calls many database RPCs
  (`get_profile_chart_of_accounts`, `save_user_account_customization`,
  `update_account_display_name`, `update_account_number`, `get_next_available_account_number`,
  `activate_template_account`, ...). Those functions already exist in the shared database —
  copy the file as-is; no database work is needed on mobile.
- The spending chart uses a web charting library (recharts-style). Rebuild with a
  React Native chart lib (e.g. victory-native / react-native-gifted-charts); keep the
  click-a-point-filters-the-table interaction.
- Categories/Contacts come from the `.entities` helper on the shared client — replicate
  those two simple list queries on mobile if the helper isn't ported.
- All money display and date formatting utilities live in `components/utils/formatters.jsx`
  and `dateRangeUtils.js` — include them if the mobile repo doesn't have them yet.
