import React, { useState, useMemo, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { supabase } from '@/api/supabaseClient';
import { getAccountTemplatesLibrary, activateTemplateAccount, resolveLibraryCategoryId } from '@/api/chartOfAccounts';
import ParentAccountDropdown from '@/components/common/ParentAccountDropdown';
import { useHouseholdPeople } from '@/hooks/useHouseholdPeople';
import { useProfile } from '@/contexts/ProfileContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import CalculatorAmountInput from '@/components/common/CalculatorAmountInput';
import ChildAvatar from '@/components/children/ChildAvatar';
import { buildCascade, findDetailType, flattenAllTemplates, VEHICLE_SUB_TYPE, REAL_ESTATE_SUB_TYPE } from '@/utils/accountCascade';
import { toast } from 'sonner';
import { Loader2, Check, ChevronRight, ChevronLeft, Plus } from 'lucide-react';
import { convertCadence } from '@/utils/cadenceUtils';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import AccountWizard from '@/components/banking/AccountWizard';
import { getIconComponent } from '@/components/utils/iconMapper';
import InlineAppearancePicker from '@/components/common/InlineAppearancePicker';
import { beyondMonthlyAPI } from '@/api/beyondMonthly';
import { differenceInMonths, format } from 'date-fns';

const SAVINGS_CADENCE_OPTIONS = [
  { value: 1, label: 'Monthly' },
  { value: 3, label: 'Every 3 months' },
  { value: 6, label: 'Every 6 months' },
  { value: 12, label: 'Yearly' },
  { value: 24, label: 'Every 2 years' },
  { value: 36, label: 'Every 3 years' },
];

const SAVINGS_DETAIL_TYPES = ['Savings', 'savings_account', 'money_market', 'certificate_of_deposit', 'High Yield Savings'];

function fmtSavings(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Math.abs(amount));
}
function formatSavingsDate(dateStr) {
  if (!dateStr) return '';
  try { return format(new Date(dateStr), 'MMM yyyy'); } catch { return ''; }
}

const VEHICLE_TYPES = ['Car', 'Truck', 'SUV', 'Motorcycle', 'RV', 'Boat', 'Other'];
const PROPERTY_TYPES = ['Single Family', 'Condo', 'Townhouse', 'Multi-Family', 'Commercial', 'Land', 'Other'];

const CADENCE_OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'bi-weekly', label: 'Bi-Weekly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

const SECTION_COLORS = {
  asset: 'bg-forest-green',
  liability: 'bg-burgundy',
  income: 'bg-sky-blue',
  expense: 'bg-terracotta',
  equity: 'bg-muted-gold',
};

const SECTION_BAR_COLORS = {
  asset: '#25533F',
  liability: '#6D1F42',
  income: '#52A5CE',
  expense: '#D67F5E',
  equity: '#876029',
};

function getInitials(firstName, lastName) {
  return `${(firstName || '').charAt(0)}${(lastName || '').charAt(0)}`.toUpperCase() || '?';
}

export default function AccountCreationDialog({ open, onOpenChange, onAccountCreated, prefillData, simpleMode = false }) {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();

  const entityType = activeProfile?.profile_type === 'household' ? 'personal' : (activeProfile?.profile_type || 'personal');

  const { data: library = [], isLoading: libraryLoading } = useQuery({
    queryKey: ['account-templates-library', entityType],
    queryFn: () => getAccountTemplatesLibrary(entityType, activeProfile?.id),
    enabled: !!open,
    staleTime: 5 * 60 * 1000,
  });

  const { data: householdPeople } = useHouseholdPeople(activeProfile?.id, { enabled: !!open });
  const { data: children = [] } = useQuery({
    queryKey: ['child-profiles-for-wizard', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('child_profiles')
        .select('id, child_name, display_name, first_name, last_name, avatar_url')
        .or(`parent_profile_id.eq.${activeProfile.id},owned_by_profile_id.eq.${activeProfile.id}`)
        .eq('is_active', true)
        .order('child_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!open && !!activeProfile?.id,
  });

  const { data: existingAccounts = [] } = useQuery({
    queryKey: ['user-chart-of-accounts', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const { data, error } = await supabase
        .from('user_chart_of_accounts')
        .select('id, display_name, class, section, is_active, parent_account_id, template_id')
        .eq('profile_id', activeProfile.id)
        .eq('is_active', true)
        .order('display_name');
      if (error) return [];
      return data || [];
    },
    enabled: !!open && !!activeProfile?.id,
    staleTime: 30 * 1000,
  });

  const { data: budgetGroupsData = [] } = useQuery({
    queryKey: ['budget-groups', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const { data, error } = await supabase
        .from('budget_groups')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .order('sort_order', { ascending: true });
      if (error) return [];
      return data || [];
    },
    enabled: !!open && !!activeProfile?.id,
    staleTime: 30 * 1000,
  });

  const { data: savingsConfigData } = useQuery({
    queryKey: ['savings-config', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return null;
      const { data, error } = await supabase
        .from('savings_config')
        .select('id, savings_account_id')
        .eq('profile_id', activeProfile.id)
        .maybeSingle();
      if (error) return null;
      return data;
    },
    enabled: !!open && !!activeProfile?.id,
    staleTime: 30 * 1000,
  });

  const { data: savingsAccounts = [] } = useQuery({
    queryKey: ['savings-accounts-list', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const { data, error } = await supabase
        .from('user_chart_of_accounts')
        .select('id, display_name, account_detail')
        .eq('profile_id', activeProfile.id)
        .eq('is_active', true)
        .eq('class', 'asset')
        .order('display_name');
      if (error) return [];
      return (data || []).filter((a) => {
        const detail = (a.account_detail || '').toLowerCase();
        return SAVINGS_DETAIL_TYPES.some((s) => s.toLowerCase() === detail) ||
          detail.includes('savings') || detail.includes('high yield') || detail.includes('money market');
      });
    },
    enabled: !!open && !!activeProfile?.id,
    staleTime: 30 * 1000,
  });

  const defaultSavingsAccountId = savingsConfigData?.savings_account_id || null;

  const cascade = useMemo(() => {
    const built = buildCascade(library);
    return { sections: built.sections.filter(s => s.value !== 'equity') };
  }, [library]);

  const [step, setStep] = useState(1);
  const [selectedSection, setSelectedSection] = useState(null);
  const [selectedAccountType, setSelectedAccountType] = useState(null);
  const [selectedDetailType, setSelectedDetailType] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [description, setDescription] = useState('');
  const [isSubaccount, setIsSubaccount] = useState(false);
  const [parentAccountId, setParentAccountId] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [categoryFilterActive, setCategoryFilterActive] = useState(false);
  const [institutionName, setInstitutionName] = useState('');
  const [last4, setLast4] = useState('');
  const [openingBalance, setOpeningBalance] = useState(0);
  const [openingBalanceDate, setOpeningBalanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [icon, setIcon] = useState(null);
  const [color, setColor] = useState(null);
  const [ownerTag, setOwnerTag] = useState('household');
  const [acquiredBeforeMarriage, setAcquiredBeforeMarriage] = useState(false);
  const [isCustodial, setIsCustodial] = useState(false);
  const [hasLoan, setHasLoan] = useState(false);
  const [loanInstitution, setLoanInstitution] = useState('');
  const [loanBalance, setLoanBalance] = useState(0);
  const [loanInterestRate, setLoanInterestRate] = useState('');
  const [loanMonthlyPayment, setLoanMonthlyPayment] = useState(0);
  const [loanStartDate, setLoanStartDate] = useState('');
  const [vehicleYear, setVehicleYear] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleVin, setVehicleVin] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [propertyAddress, setPropertyAddress] = useState('');
  const [propertyCity, setPropertyCity] = useState('');
  const [propertyState, setPropertyState] = useState('');
  const [propertyZip, setPropertyZip] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [propertyBedrooms, setPropertyBedrooms] = useState('');
  const [propertyBathrooms, setPropertyBathrooms] = useState('');
  const [propertySquareFeet, setPropertySquareFeet] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addToBudget, setAddToBudget] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState(0);
  const [budgetCadence, setBudgetCadence] = useState('monthly');
  const [budgetGroupId, setBudgetGroupId] = useState(null);
  const [addToBeyondMonthly, setAddToBeyondMonthly] = useState(false);
  const [savingsBucketType, setSavingsBucketType] = useState('recurring');
  const [savingsFullAmount, setSavingsFullAmount] = useState('');
  const [savingsCadenceMonths, setSavingsCadenceMonths] = useState(12);
  const [savingsMonthlyAmount, setSavingsMonthlyAmount] = useState('');
  const [savingsDueDate, setSavingsDueDate] = useState('');
  const [savingsTargetAmount, setSavingsTargetAmount] = useState('');
  const [savingsTargetDate, setSavingsTargetDate] = useState('');
  const [savingsStopAtTarget, setSavingsStopAtTarget] = useState(false);
  const [savingsAccountId, setSavingsAccountId] = useState(null);
  const [linkedAsset, setLinkedAsset] = useState(null);
  const [showLoanFields, setShowLoanFields] = useState(false);
  const wizardRef = useRef(null);
  const [wizardView, setWizardView] = useState('buttons');
  const [classicSearch, setClassicSearch] = useState('');
  const [classicPopoverOpen, setClassicPopoverOpen] = useState(false);
  const nameInputRef = useRef(null);
  const [nameMenuPos, setNameMenuPos] = useState(null);

  const updateNameMenuPos = () => {
    if (!nameInputRef.current) return;
    const rect = nameInputRef.current.getBoundingClientRect();
    setNameMenuPos({ top: rect.bottom + 4, left: rect.left, width: rect.width });
  };

  useLayoutEffect(() => {
    if (classicPopoverOpen) updateNameMenuPos();
  }, [classicPopoverOpen]);

  useEffect(() => {
    if (!classicPopoverOpen) return;
    const handle = (e) => {
      if (nameInputRef.current && !nameInputRef.current.closest('[data-name-wrapper]')?.contains(e.target)) {
        setClassicPopoverOpen(false);
      }
    };
    const onResize = () => updateNameMenuPos();
    document.addEventListener('mousedown', handle);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('mousedown', handle);
      window.removeEventListener('resize', onResize);
    };
  }, [classicPopoverOpen]);
  const [creationMode, setCreationMode] = useState(() => {
    try { return sessionStorage.getItem('account-creation-mode') || 'classic'; }
    catch { return 'classic'; }
  });

  const toggleCreationMode = () => {
    const next = creationMode === 'wizard' ? 'classic' : 'wizard';
    setCreationMode(next);
    try { sessionStorage.setItem('account-creation-mode', next); } catch {}
    setSelectedSection(null);
    setSelectedAccountType(null);
    setSelectedDetailType(null);
    setLinkedAsset(null);
    setShowLoanFields(false);
    setSelectedTemplateId(null);
    setCategoryFilterActive(false);
    setWizardView('buttons');
  };

  const selectedDetail = useMemo(
    () => {
      if (!selectedSection || !selectedAccountType || !selectedDetailType) return null;
      return findDetailType(cascade, selectedSection, selectedAccountType, selectedDetailType);
    },
    [cascade, selectedSection, selectedAccountType, selectedDetailType]
  );

  const isVehicle = selectedDetail?.rootData?.sub_type === VEHICLE_SUB_TYPE && selectedDetail?.rootData?.section === 'asset';
  const isProperty = selectedDetail?.rootData?.sub_type === REAL_ESTATE_SUB_TYPE && selectedDetail?.rootData?.section === 'asset';
  const linkedIsVehicle = linkedAsset?.subType === VEHICLE_SUB_TYPE;
  const linkedIsProperty = linkedAsset?.subType === REAL_ESTATE_SUB_TYPE;
  const isAssetOrLiability = selectedDetail?.rootData?.section === 'asset' || selectedDetail?.rootData?.section === 'liability';
  const showBalanceField = isAssetOrLiability;
  const showLoanToggle = (isVehicle || isProperty) && !linkedAsset;
  const needsDetailsStep = isVehicle || isProperty || (linkedAsset && (linkedAsset.subType === VEHICLE_SUB_TYPE || linkedAsset.subType === REAL_ESTATE_SUB_TYPE));
  const isCustodialEligible = !!selectedDetail?.rootData?.is_custodial_eligible;
  const isIncomeOrExpense = selectedDetail?.rootData?.section === 'income' || selectedDetail?.rootData?.section === 'expense';

  // Check if this is a loan-type liability (mortgage, auto loan, etc.) that needs loan fields on step 1
  const isLoanLiability = selectedDetail?.rootData?.section === 'liability' &&
    selectedDetail?.rootData?.sub_type !== 'Credit Card' &&
    selectedDetail?.rootData?.sub_type !== 'Line of Credit';
  const showLoanDetailFields = isLoanLiability && !showLoanToggle;

  const computedSavingsMonthly = useMemo(() => {
    if (savingsBucketType === 'ongoing') return parseFloat(savingsMonthlyAmount) || 0;
    const total = parseFloat(savingsFullAmount) || 0;
    const cadence = parseInt(savingsCadenceMonths) || 1;
    return total / cadence;
  }, [savingsBucketType, savingsMonthlyAmount, savingsFullAmount, savingsCadenceMonths]);

  const savingsPreviewText = useMemo(() => {
    if (savingsBucketType === 'recurring') {
      const total = parseFloat(savingsFullAmount) || 0;
      const cadence = parseInt(savingsCadenceMonths) || 1;
      const monthly = total / cadence;
      const cadenceLabel = SAVINGS_CADENCE_OPTIONS.find((o) => o.value === cadence)?.label || `${cadence} months`;
      return `${fmtSavings(total)} ${cadenceLabel.toLowerCase()} = ${fmtSavings(monthly)}/mo`;
    }
    const monthly = parseFloat(savingsMonthlyAmount) || 0;
    const target = parseFloat(savingsTargetAmount) || 0;
    if (target > 0) {
      const targetLabel = savingsTargetDate ? ` by ${formatSavingsDate(savingsTargetDate)}` : '';
      return `${fmtSavings(monthly)}/mo toward ${fmtSavings(target)}${targetLabel}`;
    }
    return `${fmtSavings(monthly)}/mo, no limit`;
  }, [savingsBucketType, savingsFullAmount, savingsMonthlyAmount, savingsCadenceMonths, savingsTargetAmount, savingsTargetDate]);

  useEffect(() => {
    if (selectedDetail) {
      setIcon(selectedDetail.rootData?.default_icon || null);
      setColor(selectedDetail.rootData?.default_color || null);
    }
  }, [selectedDetail]);

  const resetForm = () => {
    setStep(1);
    setSelectedSection(null);
    setSelectedAccountType(null);
    setSelectedDetailType(null);
    setLinkedAsset(null);
    setShowLoanFields(false);
    setDisplayName('');
    setDescription('');
    setIsSubaccount(false);
    setParentAccountId('');
    setSelectedTemplateId(null);
    setInstitutionName('');
    setLast4('');
    setOpeningBalance(0);
    setOpeningBalanceDate(new Date().toISOString().split('T')[0]);
    setIcon(null);
    setColor(null);
    setOwnerTag('household');
    setAcquiredBeforeMarriage(false);
    setIsCustodial(false);
    setHasLoan(false);
    setLoanInstitution('');
    setLoanBalance(0);
    setLoanInterestRate('');
    setLoanMonthlyPayment(0);
    setLoanStartDate('');
    setVehicleYear('');
    setVehicleMake('');
    setVehicleModel('');
    setVehicleVin('');
    setVehicleType('');
    setPropertyAddress('');
    setPropertyCity('');
    setPropertyState('');
    setPropertyZip('');
    setPropertyType('');
    setPropertyBedrooms('');
    setPropertyBathrooms('');
    setPropertySquareFeet('');
    setAddToBudget(false);
    setBudgetAmount(0);
    setBudgetCadence('monthly');
    setBudgetGroupId(null);
    setAddToBeyondMonthly(false);
    setSavingsBucketType('recurring');
    setSavingsFullAmount('');
    setSavingsCadenceMonths(12);
    setSavingsMonthlyAmount('');
    setSavingsDueDate('');
    setSavingsTargetAmount('');
    setSavingsTargetDate('');
    setSavingsStopAtTarget(false);
    setSavingsAccountId(null);
    setCategoryFilterActive(false);
  };

  const handleWizardSelect = (selection) => {
    setSelectedSection(selection.section);
    setSelectedAccountType(selection.accountType || null);
    setSelectedDetailType(selection.subType || null);
    setSelectedTemplateId(selection.templateId || null);
    setLinkedAsset(selection.linkedAsset || null);
    if (selection.linkedAsset) setShowLoanFields(true);
    setCategoryFilterActive(true);
    if (selection.customDisplayName) setDisplayName(selection.customDisplayName);
    if (selection.customIcon) setIcon(selection.customIcon);
    else if (selection.customColor) setColor(selection.customColor);
    if (selection.customColor) setColor(selection.customColor);
    if (!selection.customIcon && !selection.customColor) {
      const root = library.find(r => r.account_number === selection.accountNumber && r.section === selection.section);
      if (root) {
        setIcon(root.default_icon || null);
        setColor(root.default_color || null);
      }
    }
  };

  useEffect(() => {
    if (!open) {
      resetForm();
      return;
    }
    if (prefillData && cascade.sections.length > 0) {
      if (prefillData.fromBudgeting) {
        setAddToBudget(true);
        const section = cascade.sections.find(s => s.value === prefillData.section);
        if (section) setSelectedSection(section.value);
        if (prefillData.groupId) setBudgetGroupId(prefillData.groupId);
        if (prefillData.beyondMonthly) setAddToBeyondMonthly(true);
        setCategoryFilterActive(false);
        return;
      }
      setCategoryFilterActive(false);
      if (prefillData.displayName) setDisplayName(prefillData.displayName);
      if (prefillData.institutionName) setInstitutionName(prefillData.institutionName);
      if (prefillData.last4) setLast4(prefillData.last4);
      if (prefillData.openingBalance != null) setOpeningBalance(String(prefillData.openingBalance));
    }
  }, [open, prefillData, cascade]);

  const handleOwnerToggle = (personName) => {
    if (ownerTag === personName) {
      setOwnerTag('household');
      setAcquiredBeforeMarriage(false);
    } else {
      setOwnerTag(personName);
    }
  };

  const handleChildSelect = (child) => {
    const childName = child.display_name || child.child_name;
    if (ownerTag === childName) {
      setOwnerTag('household');
    } else {
      setOwnerTag(childName);
      setIsCustodial(true);
    }
  };

  const canSubmit = () => {
    if (!selectedDetail) return false;
    if (!displayName.trim()) return false;
    if (isSubaccount && !parentAccountId) return false;
    if (showBalanceField && !simpleMode && openingBalance == null) return false;
    if (hasLoan && !loanInstitution.trim()) return false;
    if (hasLoan && loanBalance == null) return false;
    if (showLoanDetailFields && !loanInstitution.trim()) return false;
    if (showLoanDetailFields && loanBalance == null) return false;
    if (isIncomeOrExpense && addToBudget && parseFloat(budgetAmount) <= 0) return false;
    if (addToBeyondMonthly && isIncomeOrExpense) {
      if (savingsBucketType === 'recurring' && (parseFloat(savingsFullAmount) || 0) <= 0) return false;
      if (savingsBucketType === 'ongoing' && (parseFloat(savingsMonthlyAmount) || 0) <= 0) return false;
    }
    return true;
  };

  const findLoanTemplate = () => {
    if (isVehicle) {
      return library.find(r => r.sub_type === 'Auto Loan' && r.section === 'liability');
    }
    if (isProperty) {
      return library.find(r => r.sub_type === 'Mortgage' && r.section === 'liability');
    }
    return null;
  };

  const handleSubmit = async () => {
    if (!canSubmit()) return;
    setIsSubmitting(true);
    try {
      const profileId = activeProfile.id;
      const templateAccountNumber = selectedDetail.rootAccountNumber;
      const effectiveDisplayName = displayName.trim() || selectedDetail.rootData?.default_display_name || selectedDetail.rootData?.sub_type || 'New Account';

      const accountId = await activateTemplateAccount(profileId, templateAccountNumber, {
        displayName: effectiveDisplayName,
        initialBalance: (showBalanceField && !simpleMode) ? parseFloat(openingBalance) || 0 : null,
        institutionName: institutionName.trim() || null,
        accountNumberLast4: last4.trim() || null,
        openingBalanceDate: openingBalanceDate || null,
        icon: icon || null,
        color: color || null,
        templateId: selectedTemplateId || null,
      });

      if (accountId) {
        const updates = {};
        if (ownerTag !== 'household') updates.owner_tag = ownerTag;
        if (acquiredBeforeMarriage) updates.acquired_before_marriage = true;
        if (isCustodial) updates.is_custodial = true;

        if (description.trim()) updates.notes = description.trim();
        let resolvedParentId = parentAccountId;
        if (isSubaccount && resolvedParentId && typeof resolvedParentId === 'string' && resolvedParentId.startsWith('library-')) {
          try {
            resolvedParentId = await resolveLibraryCategoryId(resolvedParentId, profileId);
          } catch (err) {
            toast.error('Could not activate parent category from library');
            setIsSubmitting(false);
            return;
          }
        }

        if (isSubaccount && resolvedParentId) updates.parent_account_id = resolvedParentId;

        if (isVehicle || isProperty) {
          const notes = description.trim() ? { description: description.trim() } : {};
          if (isVehicle) {
            if (vehicleYear) notes.year = vehicleYear;
            if (vehicleMake) notes.make = vehicleMake;
            if (vehicleModel) notes.model = vehicleModel;
            if (vehicleType) notes.vehicleType = vehicleType;
            if (vehicleVin) notes.vin = vehicleVin;
          }
          if (isProperty) {
            if (propertyAddress) notes.address = propertyAddress;
            if (propertyCity) notes.city = propertyCity;
            if (propertyState) notes.state = propertyState;
            if (propertyZip) notes.zip = propertyZip;
            if (propertyType) notes.propertyType = propertyType;
            if (propertyBedrooms) notes.bedrooms = propertyBedrooms;
            if (propertyBathrooms) notes.bathrooms = propertyBathrooms;
            if (propertySquareFeet) notes.squareFeet = propertySquareFeet;
          }
          if (Object.keys(notes).length > 0) updates.notes = JSON.stringify(notes);
        }

        if (Object.keys(updates).length > 0) {
          await supabase.from('user_chart_of_accounts').update(updates).eq('id', accountId);
        }

        if (hasLoan) {
          const loanTemplate = findLoanTemplate();
          if (loanTemplate) {
            const loanAccountId = await activateTemplateAccount(profileId, loanTemplate.account_number, {
              displayName: `${loanInstitution.trim()} ${isVehicle ? 'Auto Loan' : 'Mortgage'}`,
              initialBalance: parseFloat(loanBalance) || 0,
              institutionName: loanInstitution.trim() || null,
              openingBalanceDate: loanStartDate || null,
              templateId: loanTemplate.templates?.[0]?.id || null,
            });

            if (loanAccountId) {
              const loanUpdates = {};
              if (ownerTag !== 'household') loanUpdates.owner_tag = ownerTag;
              if (loanInterestRate) loanUpdates.interest_rate = parseFloat(loanInterestRate) || null;
              if (loanMonthlyPayment) loanUpdates.monthly_payment = parseFloat(loanMonthlyPayment) || null;
              if (Object.keys(loanUpdates).length > 0) {
                await supabase.from('user_chart_of_accounts').update(loanUpdates).eq('id', loanAccountId);
              }
            }
          }
        }

        // Create linked asset when user picked a loan from Things I owe and said yes to adding the asset
        if (linkedAsset) {
          const assetAccountId = await activateTemplateAccount(profileId, linkedAsset.accountNumber, {
            displayName: effectiveDisplayName,
            initialBalance: 0,
            openingBalanceDate: openingBalanceDate || null,
            icon: icon || null,
            color: color || null,
            templateId: linkedAsset.templateId || null,
          });
          if (assetAccountId) {
            const assetUpdates = {};
            if (ownerTag !== 'household') assetUpdates.owner_tag = ownerTag;
            if (isVehicle || isProperty) {
              const notes = {};
              if (isVehicle) {
                if (vehicleYear) notes.year = vehicleYear;
                if (vehicleMake) notes.make = vehicleMake;
                if (vehicleModel) notes.model = vehicleModel;
              }
              if (isProperty) {
                if (propertyAddress) notes.address = propertyAddress;
                if (propertyCity) notes.city = propertyCity;
                if (propertyState) notes.state = propertyState;
                if (propertyZip) notes.zip = propertyZip;
              }
              if (Object.keys(notes).length > 0) assetUpdates.notes = JSON.stringify(notes);
            }
            if (Object.keys(assetUpdates).length > 0) {
              await supabase.from('user_chart_of_accounts').update(assetUpdates).eq('id', assetAccountId);
            }
          }
        }
      }

      if (isIncomeOrExpense && addToBudget && accountId) {
        const monthlyAmount = convertCadence(
          parseFloat(budgetAmount) || 0,
          budgetCadence,
          'monthly'
        );

        let groupId = budgetGroupId;
        if (!groupId) {
          const defaultGroupName = selectedSection === 'income' ? 'Income' : 'General Expenses';
          const { data: existingGroups } = await supabase
            .from('budget_groups')
            .select('id')
            .eq('profile_id', profileId)
            .eq('class', selectedSection)
            .eq('name', defaultGroupName)
            .limit(1);
          if (existingGroups && existingGroups.length > 0) {
            groupId = existingGroups[0].id;
          } else {
            const { data: newGroup } = await supabase
              .from('budget_groups')
              .insert({
                profile_id: profileId,
                name: defaultGroupName,
                class: selectedSection,
                sort_order: 0,
              })
              .select('id')
              .single();
            if (newGroup) groupId = newGroup.id;
          }
        }

        await supabase.from('budgets').insert({
          profile_id: profileId,
          chart_account_id: accountId,
          allocated_amount: monthlyAmount,
          cadence: 'monthly',
          is_active: true,
          group_id: groupId,
        });

        queryClient.invalidateQueries({ queryKey: ['budgets'] });
        queryClient.invalidateQueries({ queryKey: ['budget-groups'] });
      }

      if (addToBeyondMonthly && isIncomeOrExpense && accountId) {
        const { data: existingConfig } = await supabase
          .from('savings_config')
          .select('id')
          .eq('profile_id', profileId)
          .maybeSingle();

        if (!existingConfig) {
          await supabase.from('savings_config').insert({
            profile_id: profileId,
            savings_account_id: savingsAccountId || defaultSavingsAccountId || null,
          });
        }

        const monthlyAmt = savingsBucketType === 'ongoing'
          ? (parseFloat(savingsMonthlyAmount) || 0)
          : (parseFloat(savingsFullAmount) || 0) / (parseInt(savingsCadenceMonths) || 1);

        await supabase.from('savings_buckets').insert({
          profile_id: profileId,
          linked_expense_account_id: accountId,
          name: effectiveDisplayName,
          bucket_type: savingsBucketType,
          full_amount: savingsBucketType === 'recurring' ? (parseFloat(savingsFullAmount) || 0) : null,
          monthly_amount: monthlyAmt,
          cadence_months: savingsBucketType === 'recurring' ? parseInt(savingsCadenceMonths) : null,
          next_due_date: savingsBucketType === 'recurring' && savingsDueDate ? savingsDueDate : null,
          is_paused: false,
          target_amount: savingsBucketType === 'ongoing' && savingsTargetAmount ? parseFloat(savingsTargetAmount) : null,
          target_date: savingsBucketType === 'ongoing' && savingsTargetDate ? savingsTargetDate : null,
          stop_at_target: savingsBucketType === 'ongoing' && savingsStopAtTarget,
          savings_account_id: savingsAccountId || null,
          sort_order: 0,
        });

        queryClient.invalidateQueries({ queryKey: ['savings-summary'] });
        queryClient.invalidateQueries({ queryKey: ['beyond-monthly'] });
      }

      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });

      const successMsg = isIncomeOrExpense && addToBudget && addToBeyondMonthly
        ? 'Category created, added to budget, and set up in Beyond Monthly'
        : isIncomeOrExpense && addToBudget
        ? 'Account created and added to budget'
        : isIncomeOrExpense && addToBeyondMonthly
        ? 'Category created and set up in Beyond Monthly'
        : 'Account created successfully';
      toast.success(successMsg);
      onAccountCreated?.({ id: accountId });
      onOpenChange(false);
    } catch (err) {
      toast.error(err.message || 'Failed to create account');
    } finally {
      setIsSubmitting(false);
    }
  };

  const owner = householdPeople?.owner;
  const member = householdPeople?.member;
  const ownerSelected = ownerTag === 'household' || ownerTag === (owner?.name || 'owner');
  const memberSelected = ownerTag === 'household' || ownerTag === (member?.name || 'member');

  const parentAccountSection = selectedDetail?.rootData?.section || null;
  const budgetGroupsForSection = (budgetGroupsData || []).filter(g => g.class === selectedSection);

  const allTemplates = useMemo(() => flattenAllTemplates(cascade), [cascade]);

  const allLibraryItems = useMemo(() => {
    if (!cascade?.sections) return [];
    const items = [];
    for (const section of cascade.sections) {
      for (const accountType of section.accountTypes) {
        for (const detailType of accountType.detailTypes) {
          items.push({
            section: section.value,
            sectionLabel: section.label,
            accountType: accountType.value,
            detailType: detailType.value,
            label: detailType.label,
            rootData: detailType.rootData,
            rootAccountNumber: detailType.rootAccountNumber,
            icon: detailType.rootData?.default_icon,
            color: detailType.rootData?.default_color,
            templates: detailType.templates,
          });
        }
      }
    }
    return items;
  }, [cascade]);

  const filteredLibraryItems = useMemo(() => {
    let items = allLibraryItems;
    if (selectedSection) {
      items = items.filter(i => i.section === selectedSection);
    }
    if (selectedAccountType) {
      items = items.filter(i => i.accountType === selectedAccountType);
    }
    if (selectedDetailType) {
      items = items.filter(i => i.detailType === selectedDetailType);
    }
    const search = classicSearch.toLowerCase().trim();
    if (search) {
      items = items.filter(item =>
        item.label.toLowerCase().includes(search) ||
        item.sectionLabel.toLowerCase().includes(search) ||
        item.accountType?.toLowerCase().includes(search)
      );
    }
    return items;
  }, [allLibraryItems, classicSearch, selectedSection, selectedAccountType, selectedDetailType]);

  const groupedFilteredItems = useMemo(() => {
    const groups = {};
    for (const item of filteredLibraryItems) {
      if (!groups[item.section]) groups[item.section] = { label: item.sectionLabel, items: [] };
      groups[item.section].items.push(item);
    }
    return Object.entries(groups);
  }, [filteredLibraryItems]);

  const hasExactTemplateMatch = useMemo(() => {
    const search = classicSearch.toLowerCase().trim();
    if (!search) return false;
    return allLibraryItems.some(item =>
      item.label.toLowerCase() === search ||
      (item.templates || []).some(t => (t.default_display_name || '').toLowerCase() === search)
    );
  }, [allLibraryItems, classicSearch]);

  const handleClassicSelect = (item) => {
    setSelectedSection(item.section);
    setSelectedAccountType(item.accountType);
    setSelectedDetailType(item.detailType);
    setSelectedTemplateId(null);
    setLinkedAsset(null);
    setShowLoanFields(false);
    setIsCustodial(false);
    setOwnerTag('household');
    setCategoryFilterActive(true);
    setDisplayName(item.label);
    setIcon(item.icon || null);
    setColor(item.color || null);
    setClassicPopoverOpen(false);
    setClassicSearch('');
  };

  const handleClassicCustomName = () => {
    const trimmed = classicSearch.trim();
    if (!trimmed) return;
    setDisplayName(trimmed);
    setClassicPopoverOpen(false);
    setClassicSearch('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[560px] max-w-[90vw] p-0"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="px-5 pt-5 pb-3">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg">
              Add New{needsDetailsStep && step === 2 ? ' - Details' : ''}
            </DialogTitle>
            {step === 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleCreationMode}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:border-slate-400 hover:bg-slate-50 whitespace-nowrap"
                >
                  {creationMode === 'wizard' ? 'Use classic form' : 'Use new wizard (beta)'}
                </button>
              </div>
            )}
          </div>
          {selectedDetail && step === 1 && (
            <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 mt-1">
              <div
                className="flex h-7 w-7 items-center justify-center rounded-md"
                style={{ backgroundColor: color || '#52A5CE' }}
              >
                {(() => {
                  const IconComp = getIconComponent(icon);
                  return <IconComp className="h-3.5 w-3.5 text-white" />;
                })()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-slate-800 truncate">
                  {displayName || selectedDetail.rootData?.default_display_name || selectedDetail.rootData?.sub_type || 'New account'}
                </div>
                <div className="text-xs text-slate-500 capitalize">
                  {selectedDetail.rootData?.section} · {selectedDetail.rootData?.sub_type}
                </div>
              </div>
              {isSubaccount && parentAccountId && (
                <span className="text-xs text-slate-500">sub-account</span>
              )}
              {addToBudget && isIncomeOrExpense && (
                <span className="text-xs text-blue-600 font-medium">+ budget</span>
              )}
            </div>
          )}
        </DialogHeader>

        <ScrollArea className="max-h-[70vh]">
          <div className="px-5 pb-5 space-y-4">
            {step === 1 ? (
              <>
                {creationMode === 'wizard' ? (
                  <AccountWizard
                    ref={wizardRef}
                    library={library}
                    onSelect={handleWizardSelect}
                    onViewChange={setWizardView}
                  />
                ) : (
                  <div className="space-y-4">
                    {/* Avatar icon + Name label/input in one row */}
                    <div className="flex items-end gap-3" data-name-wrapper>
                      <div className="flex-shrink-0">
                        <InlineAppearancePicker
                          color={color}
                          icon={icon}
                          onColorChange={(c) => setColor(c)}
                          onIconChange={(ic) => setIcon(ic)}
                          buttonClassName="w-20 h-20"
                          iconClassName="w-10 h-10"
                        />
                      </div>
                      <div className="flex-1 space-y-1.5">
                      <Label className="text-sm font-medium">Name</Label>
                      <Input
                        ref={nameInputRef}
                        value={categoryFilterActive ? displayName : classicSearch}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (categoryFilterActive) {
                            setDisplayName(val);
                          } else {
                            setClassicSearch(val);
                            setClassicPopoverOpen(true);
                          }
                        }}
                        onFocus={() => {
                          if (!categoryFilterActive) {
                            updateNameMenuPos();
                            setClassicPopoverOpen(true);
                          }
                        }}
                        onKeyDown={(e) => { if (e.key === 'Escape') setClassicPopoverOpen(false); }}
                        placeholder="Search or type account name..."
                        className="h-10"
                      />
                      {classicPopoverOpen && nameMenuPos && createPortal(
                        <div
                          className="fixed z-[200] rounded-md border bg-white shadow-lg"
                          style={{ top: nameMenuPos.top, left: nameMenuPos.left, width: nameMenuPos.width, maxHeight: 300, overflowY: 'auto' }}
                          onWheel={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            e.currentTarget.scrollTop += e.deltaY;
                          }}
                        >
                          <div className="p-1">
                            {groupedFilteredItems.length === 0 ? (
                              <div className="px-3 py-6 text-center text-sm text-slate-400">
                                {classicSearch.trim() ? `No matches for "${classicSearch.trim()}"` : 'Type to search accounts'}
                              </div>
                            ) : (
                              groupedFilteredItems.map(([sectionKey, group]) => (
                                <div key={sectionKey}>
                                  <div className="px-2 py-1 text-xs font-semibold text-slate-400 uppercase tracking-wide sticky top-0 bg-white">
                                    {group.label}
                                  </div>
                                  {group.items.map(item => (
                                    <button
                                      key={`${item.section}:${item.accountType}:${item.detailType}`}
                                      type="button"
                                      onMouseDown={(e) => e.preventDefault()}
                                      onClick={() => handleClassicSelect(item)}
                                      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-slate-100 transition-colors"
                                    >
                                      <div
                                        className="flex h-6 w-6 items-center justify-center rounded-md flex-shrink-0"
                                        style={{ backgroundColor: item.color || '#52A5CE' }}
                                      >
                                        {(() => { const IC = getIconComponent(item.icon); return <IC className="h-3 w-3 text-white" />; })()}
                                      </div>
                                      <span className="flex-1 truncate text-slate-700">{item.label}</span>
                                      <span className="text-xs text-slate-400 capitalize flex-shrink-0">{item.sectionLabel}</span>
                                    </button>
                                  ))}
                                </div>
                              ))
                            )}
                            {classicSearch.trim() && !hasExactTemplateMatch && selectedSection && selectedAccountType && selectedDetailType && (
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={handleClassicCustomName}
                                className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm text-blue-600 hover:bg-blue-50 transition-colors border-t mt-1"
                              >
                                <Plus className="h-4 w-4 flex-shrink-0" />
                                <span>Use "{classicSearch.trim()}" as a custom name</span>
                              </button>
                            )}
                          </div>
                        </div>,
                        document.body
                      )}
                      </div>{/* end flex-1 name column */}
                    </div>{/* end avatar + name row */}

                    {/* Account Detail selector grouped by account type */}
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Account Detail</Label>
                      <Select
                        value={selectedSection && selectedAccountType && selectedDetailType
                          ? `${selectedSection}:${selectedAccountType}:${selectedDetailType}`
                          : ''}
                        onValueChange={(value) => {
                          const item = allLibraryItems.find(option =>
                            `${option.section}:${option.accountType}:${option.detailType}` === value
                          );
                          if (item) handleClassicSelect(item);
                        }}
                      >
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder="Select an account detail..." />
                        </SelectTrigger>
                        <SelectContent position="popper" className="max-h-[300px] overflow-y-auto">
                          {cascade.sections.map(section => (
                            section.accountTypes.map(accountType => (
                              <SelectGroup key={`${section.value}:${accountType.value}`}>
                                <SelectLabel className="flex items-center gap-2 px-2 py-1.5">
                                  <span
                                    className="w-1 h-4 rounded-full flex-shrink-0"
                                    style={{ backgroundColor: SECTION_BAR_COLORS[section.value] || '#94a3b8' }}
                                  />
                                  <span className="text-xs font-semibold text-slate-600">
                                    {accountType.label}
                                  </span>
                                </SelectLabel>
                                {accountType.detailTypes.map(detailType => (
                                  <SelectItem
                                    key={`${section.value}:${accountType.value}:${detailType.value}`}
                                    value={`${section.value}:${accountType.value}:${detailType.value}`}
                                    className="pl-7"
                                  >
                                    <span className="flex w-full items-center gap-2">
                                      <span className="truncate">{detailType.label}</span>
                                      <span className="ml-auto text-xs text-slate-400 capitalize">
                                        {section.label}
                                      </span>
                                    </span>
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            ))
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {/* Make this a subaccount */}
                {selectedDetail && !simpleMode && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="is-subaccount"
                        checked={isSubaccount}
                        onCheckedChange={(checked) => {
                          setIsSubaccount(!!checked);
                          if (!checked) setParentAccountId('');
                        }}
                      />
                      <Label htmlFor="is-subaccount" className="text-sm font-medium cursor-pointer">
                        Make this a subaccount
                      </Label>
                    </div>
                    {isSubaccount && (
                      <ParentAccountDropdown
                        accountClass={parentAccountSection}
                        value={parentAccountId || null}
                        onChange={(val) => setParentAccountId(val || '')}
                        triggerClassName="h-10 text-sm"
                        enabled={open}
                      />
                    )}
                  </div>
                )}

                {/* Description */}
                {selectedDetail && !simpleMode && (
                  <div className="space-y-1.5">
                    <Label className="text-sm font-medium">Description</Label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional description for this account..."
                      className="w-full min-h-[60px] max-h-[120px] resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    />
                  </div>
                )}

                {/* Loan detail fields for liability loans (mortgage, auto loan, personal loan, etc.) */}
                {showLoanDetailFields && !simpleMode && (
                  <div className="space-y-3 border rounded-lg p-3 bg-orange-50">
                    <div className="text-sm font-medium text-slate-700">Loan Details</div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Lender Name</Label>
                      <Input
                        value={loanInstitution}
                        onChange={(e) => setLoanInstitution(e.target.value)}
                        placeholder="e.g., Wells Fargo, Chase"
                        className="h-9"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Current Balance</Label>
                        <CalculatorAmountInput
                          value={parseFloat(loanBalance) || 0}
                          onChange={(val) => setLoanBalance(val.toFixed(2))}
                          placeholder="0.00"
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Interest Rate (%)</Label>
                        <Input
                          type="text"
                          value={loanInterestRate}
                          onChange={(e) => setLoanInterestRate(e.target.value.replace(/[^0-9.]/g, ''))}
                          placeholder="0.00"
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Monthly Payment</Label>
                        <CalculatorAmountInput
                          value={parseFloat(loanMonthlyPayment) || 0}
                          onChange={(val) => setLoanMonthlyPayment(val.toFixed(2))}
                          placeholder="0.00"
                          className="h-9"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Loan Start Date</Label>
                      <Input
                        type="date"
                        value={loanStartDate}
                        onChange={(e) => setLoanStartDate(e.target.value)}
                        className="h-9"
                      />
                    </div>
                  </div>
                )}

                {/* Institution + Last 4 */}
                {selectedDetail && !simpleMode && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Institution</Label>
                      <Input
                        value={institutionName}
                        onChange={(e) => setInstitutionName(e.target.value)}
                        placeholder="e.g., Chase, Vanguard"
                        className="h-10"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Last 4 Digits</Label>
                      <Input
                        value={last4}
                        onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="1234"
                        maxLength={4}
                        className="h-10"
                      />
                    </div>
                  </div>
                )}

                {/* Current Balance */}
                {showBalanceField && !simpleMode && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">
                        Current Balance
                      </Label>
                      <CalculatorAmountInput
                        value={parseFloat(openingBalance) || 0}
                        onChange={(val) => setOpeningBalance(val.toFixed(2))}
                        placeholder="0.00"
                        className="h-10"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">As of Date</Label>
                      <Input
                        type="date"
                        value={openingBalanceDate}
                        onChange={(e) => setOpeningBalanceDate(e.target.value)}
                        className="h-10"
                      />
                    </div>
                  </div>
                )}

                {/* Ownership */}
                {isAssetOrLiability && !simpleMode && (
                  <div className="space-y-3 border-t pt-3">
                    {!isCustodial && (owner || member) && (
                      <div className="space-y-1.5">
                        <Label className="text-sm font-medium">Ownership</Label>
                        <p className="text-xs text-slate-500">Who owns this account?</p>
                        <div className="flex items-center gap-3 pt-1">
                          {owner && (
                            <button type="button" onClick={() => handleOwnerToggle(owner.name)} className="group flex flex-col items-center gap-1">
                              <Avatar className={`h-10 w-10 transition-all ${ownerSelected ? 'ring-2 ring-blue-500' : 'ring-2 ring-transparent opacity-40'}`}>
                                <AvatarImage src={owner.avatarUrl} alt={owner.name} />
                                <AvatarFallback className="text-xs bg-blue-100 text-blue-700 font-medium">{getInitials(owner.firstName, owner.lastName)}</AvatarFallback>
                              </Avatar>
                              <span className="text-xs text-slate-600">{owner.firstName || owner.name}</span>
                            </button>
                          )}
                          {member && (
                            <button type="button" onClick={() => handleOwnerToggle(member.name)} className="group flex flex-col items-center gap-1">
                              <Avatar className={`h-10 w-10 transition-all ${memberSelected ? 'ring-2 ring-blue-500' : 'ring-2 ring-transparent opacity-40'}`}>
                                <AvatarImage src={member.avatarUrl} alt={member.name} />
                                <AvatarFallback className="text-xs bg-blue-100 text-blue-700 font-medium">{getInitials(member.firstName, member.lastName)}</AvatarFallback>
                              </Avatar>
                              <span className="text-xs text-slate-600">{member.firstName || member.name}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {isCustodial && children.length > 0 && (
                      <div className="space-y-1.5">
                        <Label className="text-sm font-medium">Owned by</Label>
                        <p className="text-xs text-slate-500">Which child owns this account?</p>
                        <div className="flex items-center gap-3 pt-1 flex-wrap">
                          {children.map(child => {
                            const childName = child.display_name || child.child_name;
                            const isSelected = ownerTag === childName;
                            return (
                              <button key={child.id} type="button" onClick={() => handleChildSelect(child)} className="group flex flex-col items-center gap-1">
                                <ChildAvatar child={child} className={`w-10 h-10 text-xs transition-all ${isSelected ? 'ring-2 ring-blue-500' : 'ring-2 ring-transparent opacity-40'}`} />
                                <span className="text-xs text-slate-600">{childName}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {!isCustodial && ownerTag !== 'household' && (
                      <div className="flex items-start gap-3">
                        <Checkbox
                          id="new-acct-abm"
                          checked={acquiredBeforeMarriage}
                          onCheckedChange={(checked) => setAcquiredBeforeMarriage(!!checked)}
                          className="mt-0.5"
                        />
                        <div>
                          <Label htmlFor="new-acct-abm" className="text-sm font-medium cursor-pointer">Acquired before marriage</Label>
                          <p className="text-xs text-slate-500">Marks this as separate property</p>
                        </div>
                      </div>
                    )}

                    {isCustodialEligible && (
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="new-acct-custodial"
                        checked={isCustodial}
                        onCheckedChange={(checked) => {
                          setIsCustodial(!!checked);
                          if (!checked) setOwnerTag('household');
                        }}
                        className="mt-0.5"
                      />
                      <div>
                        <Label htmlFor="new-acct-custodial" className="text-sm font-medium cursor-pointer">Custodial account</Label>
                        <p className="text-xs text-slate-500">Belongs to a child — excluded from net worth</p>
                      </div>
                    </div>
                    )}
                  </div>
                )}

                {/* Add to Budget (Income/Expense) */}
                {isIncomeOrExpense && !simpleMode && (
                  <div className="space-y-3 border rounded-lg p-3 bg-blue-50/50">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-sm font-medium">Add to budget</Label>
                        <p className="text-xs text-slate-500">Create a budget for this category</p>
                      </div>
                      <Switch
                        checked={addToBudget}
                        onCheckedChange={setAddToBudget}
                      />
                    </div>
                    {addToBudget && (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <Label className="text-xs">Budget Amount</Label>
                            <CalculatorAmountInput
                              value={parseFloat(budgetAmount) || 0}
                              onChange={(val) => setBudgetAmount(val.toFixed(2))}
                              placeholder="0.00"
                              className="h-9"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">Cadence</Label>
                            <Select value={budgetCadence} onValueChange={setBudgetCadence}>
                              <SelectTrigger className="h-9">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent position="popper">
                                {CADENCE_OPTIONS.map(opt => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        {budgetGroupsForSection.length > 1 && (
                          <div className="space-y-1.5">
                            <Label className="text-xs">Budget Group</Label>
                            <Select
                              value={budgetGroupId || ''}
                              onValueChange={setBudgetGroupId}
                            >
                              <SelectTrigger className="h-9">
                                <SelectValue placeholder="Select group..." />
                              </SelectTrigger>
                              <SelectContent position="popper">
                                {budgetGroupsForSection.map(group => (
                                  <SelectItem key={group.id} value={group.id}>
                                    {group.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Beyond Monthly (Expense only) */}
                {isIncomeOrExpense && !simpleMode && selectedSection === 'expense' && (
                  <div className="space-y-3 border rounded-lg p-3 bg-emerald-50/50">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-sm font-medium">Not a monthly expense?</Label>
                        <p className="text-xs text-slate-500">Set aside money for it in Beyond Monthly</p>
                      </div>
                      <Switch
                        checked={addToBeyondMonthly}
                        onCheckedChange={setAddToBeyondMonthly}
                      />
                    </div>
                    {addToBeyondMonthly && (
                      <div className="space-y-3 pt-1">
                        <RadioGroup value={savingsBucketType} onValueChange={setSavingsBucketType} className="space-y-2">
                          <label className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                            savingsBucketType === 'recurring' ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200 hover:bg-slate-50'
                          }`}>
                            <RadioGroupItem value="recurring" className="mt-0.5" />
                            <div className="space-y-1.5 flex-1 min-w-0">
                              <span className="text-sm font-medium text-slate-700">Recurring cost</span>
                              <p className="text-xs text-slate-500">Comes every few months or yearly.</p>
                              {savingsBucketType === 'recurring' && (
                                <div className="space-y-2 pt-1.5">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-500 w-14 shrink-0">Amount</span>
                                    <div className="flex items-center gap-1 flex-1">
                                      <span className="text-xs text-slate-400">$</span>
                                      <Input
                                        type="text"
                                        value={savingsFullAmount}
                                        onChange={(e) => setSavingsFullAmount(e.target.value.replace(/[^\d]/g, ''))}
                                        className="h-8 text-sm tabular-nums"
                                        placeholder="300"
                                      />
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-500 w-14 shrink-0">How often</span>
                                    <Select value={String(savingsCadenceMonths)} onValueChange={(v) => setSavingsCadenceMonths(parseInt(v))}>
                                      <SelectTrigger className="h-8 text-sm flex-1"><SelectValue /></SelectTrigger>
                                      <SelectContent>
                                        {SAVINGS_CADENCE_OPTIONS.map((opt) => (
                                          <SelectItem key={opt.value} value={String(opt.value)}>{opt.label}</SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-500 w-14 shrink-0">Due date</span>
                                    <Input
                                      type="date"
                                      value={savingsDueDate}
                                      onChange={(e) => setSavingsDueDate(e.target.value)}
                                      className="h-8 text-sm flex-1"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          </label>
                          <label className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                            savingsBucketType === 'ongoing' ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200 hover:bg-slate-50'
                          }`}>
                            <RadioGroupItem value="ongoing" className="mt-0.5" />
                            <div className="space-y-1.5 flex-1 min-w-0">
                              <span className="text-sm font-medium text-slate-700">Ongoing savings</span>
                              <p className="text-xs text-slate-500">Set aside a monthly amount with no end date.</p>
                              {savingsBucketType === 'ongoing' && (
                                <div className="space-y-2 pt-1.5">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-500 w-14 shrink-0">Monthly</span>
                                    <div className="flex items-center gap-1 flex-1">
                                      <span className="text-xs text-slate-400">$</span>
                                      <Input
                                        type="text"
                                        value={savingsMonthlyAmount}
                                        onChange={(e) => setSavingsMonthlyAmount(e.target.value.replace(/[^\d]/g, ''))}
                                        className="h-8 text-sm tabular-nums"
                                        placeholder="400"
                                      />
                                    </div>
                                  </div>
                                  <p className="text-[10px] text-slate-400">Optional: set a one-time goal target</p>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-500 w-14 shrink-0">Target</span>
                                    <div className="flex items-center gap-1 flex-1">
                                      <span className="text-xs text-slate-400">$</span>
                                      <Input
                                        type="text"
                                        value={savingsTargetAmount}
                                        onChange={(e) => setSavingsTargetAmount(e.target.value.replace(/[^\d]/g, ''))}
                                        className="h-8 text-sm tabular-nums"
                                        placeholder="5000"
                                      />
                                    </div>
                                  </div>
                                  {savingsTargetAmount && (
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs text-slate-500 w-14 shrink-0">By</span>
                                      <Input
                                        type="date"
                                        value={savingsTargetDate}
                                        onChange={(e) => setSavingsTargetDate(e.target.value)}
                                        className="h-8 text-sm flex-1"
                                      />
                                    </div>
                                  )}
                                  {savingsTargetAmount && (
                                    <label className="flex items-center gap-2 pt-1">
                                      <Switch
                                        checked={savingsStopAtTarget}
                                        onCheckedChange={setSavingsStopAtTarget}
                                        className="scale-90"
                                      />
                                      <span className="text-xs text-slate-600">Stop contributions when target reached</span>
                                    </label>
                                  )}
                                </div>
                              )}
                            </div>
                          </label>
                        </RadioGroup>

                        {savingsAccounts.length > 0 && (
                          <div className="space-y-1.5">
                            <Label className="text-xs">Savings Account (optional)</Label>
                            <Select
                              value={savingsAccountId || '__default__'}
                              onValueChange={(v) => setSavingsAccountId(v === '__default__' ? null : v)}
                            >
                              <SelectTrigger className="h-9">
                                <SelectValue placeholder="Use default savings account" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__default__">Use default savings account</SelectItem>
                                {savingsAccounts.map((acc) => (
                                  <SelectItem key={acc.id} value={acc.id}>{acc.display_name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <p className="text-[10px] text-slate-400">
                              {defaultSavingsAccountId
                                ? 'A different account lets this bucket pull from its own dedicated savings.'
                                : 'No default savings account is configured yet — pick one below to assign it here.'}
                            </p>
                          </div>
                        )}

                        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                          <p className="text-xs text-slate-600"><span className="font-medium">{savingsPreviewText}</span></p>
                          <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">Set aside: {fmtSavings(computedSavingsMonthly)}/month</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                {/* Step 2: Vehicle or Property Details */}

                {/* Vehicle Fields */}
                {(isVehicle || linkedIsVehicle) && (
                  <div className="space-y-3 border rounded-lg p-3 bg-slate-50">
                    <div className="text-sm font-medium text-slate-700">Vehicle Details</div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Year</Label>
                        <Input
                          type="number"
                          value={vehicleYear}
                          onChange={(e) => setVehicleYear(e.target.value)}
                          placeholder="2024"
                          min="1900"
                          max={new Date().getFullYear() + 1}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Make</Label>
                        <Input
                          value={vehicleMake}
                          onChange={(e) => setVehicleMake(e.target.value)}
                          placeholder="Toyota"
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Model</Label>
                        <Input
                          value={vehicleModel}
                          onChange={(e) => setVehicleModel(e.target.value)}
                          placeholder="Camry"
                          className="h-9"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Type</Label>
                        <Select value={vehicleType} onValueChange={setVehicleType}>
                          <SelectTrigger className="h-9"><SelectValue placeholder="Select..." /></SelectTrigger>
                          <SelectContent position="popper">
                            {VEHICLE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">VIN</Label>
                        <Input
                          value={vehicleVin}
                          onChange={(e) => setVehicleVin(e.target.value)}
                          placeholder="1HGBH41JXMN109186"
                          maxLength={17}
                          className="h-9"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Property Fields */}
                {(isProperty || linkedIsProperty) && (
                  <div className="space-y-3 border rounded-lg p-3 bg-slate-50">
                    <div className="text-sm font-medium text-slate-700">Property Details</div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Address</Label>
                      <Input
                        value={propertyAddress}
                        onChange={(e) => setPropertyAddress(e.target.value)}
                        placeholder="123 Main St"
                        className="h-9"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">City</Label>
                        <Input
                          value={propertyCity}
                          onChange={(e) => setPropertyCity(e.target.value)}
                          placeholder="New York"
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">State</Label>
                        <Input
                          value={propertyState}
                          onChange={(e) => setPropertyState(e.target.value)}
                          placeholder="NY"
                          maxLength={2}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">ZIP</Label>
                        <Input
                          value={propertyZip}
                          onChange={(e) => setPropertyZip(e.target.value)}
                          placeholder="10001"
                          className="h-9"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Type</Label>
                        <Select value={propertyType} onValueChange={setPropertyType}>
                          <SelectTrigger className="h-9"><SelectValue placeholder="..." /></SelectTrigger>
                          <SelectContent position="popper">
                            {PROPERTY_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Beds</Label>
                        <Input
                          type="number"
                          value={propertyBedrooms}
                          onChange={(e) => setPropertyBedrooms(e.target.value)}
                          placeholder="3"
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Baths</Label>
                        <Input
                          type="number"
                          value={propertyBathrooms}
                          onChange={(e) => setPropertyBathrooms(e.target.value)}
                          placeholder="2"
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Sq Ft</Label>
                        <Input
                          type="number"
                          value={propertySquareFeet}
                          onChange={(e) => setPropertySquareFeet(e.target.value)}
                          placeholder="2000"
                          className="h-9"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Loan Toggle */}
                {showLoanToggle && (
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="has-loan"
                      checked={hasLoan}
                      onCheckedChange={(checked) => setHasLoan(!!checked)}
                    />
                    <Label htmlFor="has-loan" className="text-sm font-medium cursor-pointer">
                      {isVehicle ? 'I have an auto loan on this vehicle' : 'I have a mortgage on this property'}
                    </Label>
                  </div>
                )}

                {/* Loan Fields */}
                {hasLoan && (
                  <div className="space-y-3 border rounded-lg p-3 bg-orange-50">
                    <div className="text-sm font-medium text-slate-700">
                      {isVehicle ? 'Auto Loan Details' : 'Mortgage Details'}
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Lender Name</Label>
                      <Input
                        value={loanInstitution}
                        onChange={(e) => setLoanInstitution(e.target.value)}
                        placeholder="e.g., Wells Fargo, Chase"
                        className="h-9"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Current Balance</Label>
                        <CalculatorAmountInput
                          value={parseFloat(loanBalance) || 0}
                          onChange={(val) => setLoanBalance(val.toFixed(2))}
                          placeholder="0.00"
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Interest Rate (%)</Label>
                        <Input
                          type="text"
                          value={loanInterestRate}
                          onChange={(e) => setLoanInterestRate(e.target.value.replace(/[^0-9.]/g, ''))}
                          placeholder="0.00"
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Monthly Payment</Label>
                        <CalculatorAmountInput
                          value={parseFloat(loanMonthlyPayment) || 0}
                          onChange={(val) => setLoanMonthlyPayment(val.toFixed(2))}
                          placeholder="0.00"
                          className="h-9"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Loan Start Date</Label>
                      <Input
                        type="date"
                        value={loanStartDate}
                        onChange={(e) => setLoanStartDate(e.target.value)}
                        className="h-9"
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="flex justify-between gap-3 px-5 py-4 border-t">
          {step === 1 ? (
            <>
              {(creationMode === 'wizard' && wizardView !== 'buttons') ? (
                <Button variant="outline" onClick={() => wizardRef.current?.back()} disabled={isSubmitting}>
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Back
                </Button>
              ) : (
                <div />
              )}
              <div className="flex gap-3">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                Cancel
              </Button>
              {needsDetailsStep ? (
                <Button
                  onClick={() => setStep(2)}
                  disabled={!canSubmit() || isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Continue
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={!canSubmit() || isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-1" />
                      {isIncomeOrExpense && addToBudget ? 'Add Account & Budget' : 'Add Account'}
                    </>
                  )}
                </Button>
              )}
              </div>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setStep(1)} disabled={isSubmitting}>
                <ChevronLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={!canSubmit() || isSubmitting}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 mr-1" />
                    {isIncomeOrExpense && addToBudget ? 'Add Account & Budget' : 'Add Account'}
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
