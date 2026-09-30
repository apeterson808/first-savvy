import React, { useState, useMemo, useEffect, useRef } from 'react';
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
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
import AccountWizard from '@/components/banking/AccountWizard';
import { getIconComponent } from '@/components/utils/iconMapper';
import InlineAppearancePicker from '@/components/common/InlineAppearancePicker';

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
  const [linkedAsset, setLinkedAsset] = useState(null);
  const [showLoanFields, setShowLoanFields] = useState(false);
  const wizardRef = useRef(null);
  const [wizardView, setWizardView] = useState('buttons');
  const [classicSearch, setClassicSearch] = useState('');
  const [classicPopoverOpen, setClassicPopoverOpen] = useState(false);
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

  const selectedAccountTypeOption = selectedSection && selectedAccountType
    ? `${selectedSection}:${selectedAccountType}`
    : '';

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

  const handleAccountTypeChange = (val) => {
    const [section, accountType] = (val || '').split(':');
    setSelectedSection(section || null);
    setSelectedAccountType(accountType || null);
    setSelectedDetailType(null);
    setIsSubaccount(false);
    setParentAccountId('');
    setSelectedTemplateId(null);
    setLinkedAsset(null);
    setShowLoanFields(false);
    setIsCustodial(false);
    setOwnerTag('household');
    setCategoryFilterActive(true);
    if (displayName) {
      const stillValid = allLibraryItems.some(i =>
        i.section === section && i.accountType === accountType && i.label === displayName
      );
      if (!stillValid) setDisplayName('');
    }
  };

  const handleDetailTypeChange = (val) => {
    setSelectedDetailType(val);
    setIsSubaccount(false);
    setParentAccountId('');
    setSelectedTemplateId(null);
    setLinkedAsset(null);
    setShowLoanFields(false);
    setCategoryFilterActive(true);
    if (displayName) {
      const stillValid = allLibraryItems.some(i =>
        i.section === selectedSection &&
        i.accountType === selectedAccountType &&
        i.detailType === val &&
        i.label === displayName
      );
      if (!stillValid) setDisplayName('');
    }
  };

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

      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });

      toast.success(isIncomeOrExpense && addToBudget ? 'Account created and added to budget' : 'Account created successfully');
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

  const availableAccountTypes = cascade.sections.find(s => s.value === selectedSection)?.accountTypes || [];
  const availableDetailTypes = availableAccountTypes.find(at => at.value === selectedAccountType)?.detailTypes || [];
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

  const handleClassicDetailTypeChange = (val) => {
    handleDetailTypeChange(val);
    const detail = availableDetailTypes.find(dt => dt.value === val);
    if (detail) setDisplayName(detail.label);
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
                    {/* Icon/color picker + Account Name selector */}
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Account Name</Label>
                      <div className="flex items-center gap-2">
                        <InlineAppearancePicker
                          color={color}
                          icon={icon}
                          onColorChange={(c) => setColor(c)}
                          onIconChange={(ic) => setIcon(ic)}
                          buttonClassName="w-10 h-10"
                          iconClassName="w-5 h-5"
                        />
                        <Popover open={classicPopoverOpen} onOpenChange={setClassicPopoverOpen}>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              className="flex flex-1 items-center gap-2 rounded-md border border-input bg-transparent h-10 px-3 text-left text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                              {selectedDetail ? (
                                <>
                                  <span className="flex-1 truncate text-slate-800">
                                    {displayName || selectedDetail.label}
                                  </span>
                                  <span className="text-xs text-slate-400 capitalize flex-shrink-0">
                                    {selectedDetail.rootData?.section}
                                  </span>
                                </>
                              ) : (
                                <span className="text-muted-foreground">Search or select an account...</span>
                              )}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-[460px] p-0" align="start">
                            <div className="p-2 border-b">
                              <Input
                                value={classicSearch}
                                onChange={(e) => setClassicSearch(e.target.value)}
                                placeholder="Type to filter..."
                                className="h-9"
                                autoFocus
                              />
                            </div>
                            <ScrollArea className="h-[300px]">
                              <div className="p-1">
                                {groupedFilteredItems.length === 0 && (
                                  <div className="px-3 py-6 text-center text-sm text-slate-400">
                                    {classicSearch.trim()
                                      ? `No template matches "${classicSearch.trim()}"`
                                      : 'No accounts found'}
                                  </div>
                                )}
                                {groupedFilteredItems.map(([sectionKey, group]) => (
                                  <div key={sectionKey}>
                                    <div className="px-2 py-1 text-xs font-semibold text-slate-400 uppercase tracking-wide sticky top-0 bg-white">
                                      {group.label}
                                    </div>
                                    {group.items.map(item => (
                                      <button
                                        key={`${item.section}:${item.accountType}:${item.detailType}`}
                                        type="button"
                                        onClick={() => handleClassicSelect(item)}
                                        className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-slate-100 transition-colors"
                                      >
                                        <div
                                          className="flex h-6 w-6 items-center justify-center rounded-md flex-shrink-0"
                                          style={{ backgroundColor: item.color || '#52A5CE' }}
                                        >
                                          {(() => {
                                            const IconComp = getIconComponent(item.icon);
                                            return <IconComp className="h-3 w-3 text-white" />;
                                          })()}
                                        </div>
                                        <span className="flex-1 truncate text-slate-700">{item.label}</span>
                                        <span className="text-xs text-slate-400 capitalize flex-shrink-0">{item.sectionLabel}</span>
                                      </button>
                                    ))}
                                  </div>
                                ))}
                                {classicSearch.trim() && !hasExactTemplateMatch && selectedSection && selectedAccountType && selectedDetailType && (
                                  <button
                                    type="button"
                                    onClick={handleClassicCustomName}
                                    className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm text-blue-600 hover:bg-blue-50 transition-colors border-t mt-1"
                                  >
                                    <Plus className="h-4 w-4 flex-shrink-0" />
                                    <span className="flex-1">Use "{classicSearch.trim()}" as a custom name</span>
                                  </button>
                                )}
                              </div>
                            </ScrollArea>
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>

                    {/* Account Type + Account Detail on the same row */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-sm font-medium">Account Type</Label>
                        <Select
                          value={selectedAccountTypeOption}
                          onValueChange={handleAccountTypeChange}
                        >
                          <SelectTrigger className="h-10"><SelectValue placeholder="Select type..." /></SelectTrigger>
                          <SelectContent>
                            {cascade.sections.map(section => (
                              <SelectGroup key={section.value}>
                                <SelectLabel className="flex items-center gap-2 px-2 py-1.5">
                                  <span
                                    className="w-1 h-4 rounded-full flex-shrink-0"
                                    style={{ backgroundColor: SECTION_BAR_COLORS[section.value] || '#94a3b8' }}
                                  />
                                  <span className="text-xs font-bold uppercase tracking-widest"
                                    style={{ color: SECTION_BAR_COLORS[section.value] || '#64748b' }}>
                                    {section.label}
                                  </span>
                                </SelectLabel>
                                {section.accountTypes.map(at => (
                                  <SelectItem
                                    key={`${section.value}:${at.value}`}
                                    value={`${section.value}:${at.value}`}
                                    className="pl-6"
                                  >
                                    {at.label}
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-sm font-medium">Account Detail</Label>
                        <Select
                          value={selectedDetailType || ''}
                          onValueChange={handleClassicDetailTypeChange}
                          disabled={!selectedSection || !selectedAccountType}
                        >
                          <SelectTrigger className="h-10">
                            <SelectValue placeholder={selectedSection && selectedAccountType ? 'Select detail...' : 'Select type first'} />
                          </SelectTrigger>
                          <SelectContent>
                            {availableDetailTypes.map(dt => (
                              <SelectItem key={dt.value} value={dt.value}>
                                {dt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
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
                              <SelectContent>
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
                              <SelectContent>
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
                          <SelectContent>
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
                          <SelectContent>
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
