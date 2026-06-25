import React, { useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTemplateAccountTypesByClass, useTemplateAccountDetailsByType } from '@/hooks/useChartOfAccounts';
import { formatLabel } from '@/components/utils/formatters';

const TYPE_LABELS = {
  bank_account: 'Bank Account',
  cash: 'Cash',
  investments: 'Investments',
  real_estate: 'Real Estate',
  vehicle: 'Vehicle',
  personal_property: 'Personal Property',
  credit_card: 'Credit Card',
  loans: 'Loans',
  equity_adjustments: 'Equity Adjustments',
  earned_income: 'Earned Income',
  passive_income: 'Passive Income',
  non_taxable_other: 'Non-Taxable & Other',
  uncategorized: 'Uncategorized',
  fixed_expenses: 'Fixed Expenses',
  variable_expenses: 'Variable Expenses',
  discretionary_expenses: 'Discretionary Expenses',
};

const DETAIL_LABELS = {
  account_401k: '401(k)',
  plan_529: '529 Plan',
  roth_ira: 'Roth IRA',
  traditional_ira: 'Traditional IRA',
  hsa_investment: 'HSA Investment',
  brokerage_account: 'Brokerage Account',
  crypto_wallet: 'Crypto Wallet',
  private_investment: 'Private Investment',
  other_investment: 'Other Investment',
  checking_account: 'Checking Account',
  savings_account: 'Savings Account',
  high_yield_savings: 'High-Yield Savings',
  money_market: 'Money Market',
  cash_on_hand: 'Cash on Hand',
  digital_wallet_cash: 'Digital Wallet',
  emergency_cash: 'Emergency Cash',
  petty_cash: 'Petty Cash',
  physical_cash: 'Physical Cash',
  primary_residence: 'Primary Residence',
  secondary_residence: 'Secondary Residence',
  other_real_estate: 'Other Real Estate',
  personal_vehicle: 'Personal Vehicle',
  recreational_vehicle: 'Recreational Vehicle',
  other_vehicle: 'Other Vehicle',
  other_personal_property: 'Other Personal Property',
  personal_credit_card: 'Personal Credit Card',
  mortgage_primary: 'Primary Mortgage',
  mortgage_secondary: 'Secondary Mortgage',
  auto_loan: 'Auto Loan',
  student_loan: 'Student Loan',
  personal_loan: 'Personal Loan',
  line_of_credit: 'Line of Credit',
  medical_debt: 'Medical Debt',
  rv_loan: 'RV Loan',
  other_debt: 'Other Debt',
  opening_balance_equity: 'Opening Balance Equity',
  net_worth_adjustment: 'Net Worth Adjustment',
  non_taxable_other: 'Non-Taxable & Other',
  food_dining: 'Food & Dining',
  earned_income: 'Earned Income',
  passive_income: 'Passive Income',
};

export default function TypeDetailSelector({
  classFilter,
  accountType,
  accountDetail,
  onTypeChange,
  onDetailChange,
  typeLabel = 'Account Type',
  detailLabel = 'Account Detail',
  required = false,
  disabled = false
}) {
  const { accountTypes: availableTypes = [], isLoading: typesLoading } = useTemplateAccountTypesByClass(classFilter);
  const { accountDetails: availableDetails = [], isLoading: detailsLoading } = useTemplateAccountDetailsByType(classFilter, accountType);

  useEffect(() => {
    if (accountType && availableDetails.length > 0 && accountDetail && !availableDetails.includes(accountDetail)) {
      onDetailChange?.(null);
    }
  }, [accountType, classFilter, availableDetails]);

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="account-type">
          {typeLabel}
          {required && <span className="text-red-500">*</span>}
        </Label>
        <Select
          value={accountType || ''}
          onValueChange={(value) => onTypeChange?.(value)}
          disabled={disabled || typesLoading}
        >
          <SelectTrigger id="account-type">
            <SelectValue placeholder={typesLoading ? "Loading..." : "Select type"} />
          </SelectTrigger>
          <SelectContent>
            {availableTypes.map((type) => (
              <SelectItem key={type} value={type}>
                {TYPE_LABELS[type] || formatLabel(type)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {accountType && availableDetails.length > 0 && (
        <div>
          <Label htmlFor="account-detail">
            {detailLabel}
            {required && <span className="text-red-500">*</span>}
          </Label>
          <Select
            value={accountDetail || ''}
            onValueChange={(value) => onDetailChange?.(value)}
            disabled={disabled || detailsLoading}
          >
            <SelectTrigger id="account-detail">
              <SelectValue placeholder={detailsLoading ? "Loading..." : "Select detail"} />
            </SelectTrigger>
            <SelectContent>
              {availableDetails.map((detail) => (
                <SelectItem key={detail} value={detail}>
                  {DETAIL_LABELS[detail] || formatLabel(detail)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}
