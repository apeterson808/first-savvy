# Split-Transaction Flow Proposal (Phase 2.9)

## Problem

Loan payments (mortgage, auto loan, etc.) combine principal and interest in a single payment, but they need to post to different accounts:
- **Principal** reduces the liability (e.g., 2100 Mortgage, 2250 Auto Loan)
- **Interest** is an expense (e.g., 9900.2 Mortgage Interest & Escrow, 9920.3 Auto Loan Interest)

Today, the user must manually create two separate transactions or accept an imprecise single-category assignment.

## Current Infrastructure

The app already has a `transaction_splits` table and API (`src/api/transactionSplits.js`):
- `createTransactionSplits(transactionId, profileId, userId, splits)` — creates split lines, marks `is_split = true`
- `updateTransactionSplits` — deletes old splits and creates new ones
- `deleteTransactionSplits` — removes splits, marks `is_split = false`
- `validateSplitTotal` — RPC that checks splits sum to the transaction amount

Each split has: `transaction_id`, `profile_id`, `user_id`, `category_account_id`, `amount`, `description`.

## Proposed Flow

### 1. Detection
When a user categorizes a transaction against a liability account (class = liability) OR a loan-type expense account (9900.2, 9920.3), show a prompt: "This looks like a loan payment. Split into principal and interest?"

### 2. Split UI
A modal with two lines pre-filled:
- **Line 1: Principal** — category = the liability account (e.g., 2100 Mortgage), amount = principal portion
- **Line 2: Interest** — category = the interest expense (e.g., 9900.2 Mortgage Interest & Escrow), amount = interest portion

The user enters or adjusts the two amounts. The UI validates they sum to the total transaction amount.

### 3. Mapping Table
Add a `loan_split_mappings` system table that maps liability accounts to their interest expense counterparts:

| liability_account | interest_expense_account | default_split_pct |
|---|---|---|
| 2100 Mortgage | 9900.2 Mortgage Interest & Escrow | 80 (typical early-year principal) |
| 2250 Auto Loan | 9920.3 Auto Loan Interest | 70 |

The `default_split_pct` is a starting suggestion — the user adjusts per payment. Over time, an auto-learn rule could track the user's typical split ratio per loan.

### 4. Save
On save, call `createTransactionSplits` with the two lines. The transaction's primary `category_account_id` stays as the liability (principal), and the split adds the interest expense line.

### 5. Display
Transactions with `is_split = true` show a split icon in the transaction list. Expanding reveals the split lines with their respective categories and amounts.

## Scope

This is a proposal only — no code changes. Implementation would require:
- New `loan_split_mappings` table (system-managed)
- Split UI modal component
- Detection logic in the transaction review dialog
- Auto-learn rule for split ratios
