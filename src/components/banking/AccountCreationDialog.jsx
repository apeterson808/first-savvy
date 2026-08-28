import React, { useState, useMemo, useEffect } from 'react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { supabase } from '@/api/supabaseClient';
import { getAccountTemplatesLibrary, activateTemplateAccount } from '@/api/chartOfAccounts';
import { useHouseholdPeople } from '@/hooks/useHouseholdPeople';
import { useProfile } from '@/contexts/ProfileContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import AppearancePicker from '@/components/common/AppearancePicker';
import CalculatorAmountInput from '@/components/common/CalculatorAmountInput';
import ChildAvatar from '@/components/children/ChildAvatar';
import { getIconComponent } from '../utils/iconMapper';
import { toast } from 'sonner';
import { Loader2, ChevronDown, ChevronUp, Check } from 'lucide-react';

const SECTION_LABELS = {
  assets: 'Assets',
  liabilities: 'Liabilities',
  equity: 'Equity',
  revenue: 'Income',
  expenses: 'Expenses',
  cogs: 'Cost of Goods Sold',
};

const SECTION_ORDER = ['assets', 'liabilities', 'equity', 'revenue', 'expenses', 'cogs'];

const VEHICLE_TYPES = ['Car', 'Truck', 'SUV', 'Motorcycle', 'RV', 'Boat', 'Other'];
const PROPERTY_TYPES = ['Single Family', 'Condo', 'Townhouse', 'Multi-Family', 'Commercial', 'Land', 'Other'];

const PROPERTY_TYPE = 'Real Estate';
const VEHICLE_TYPE = 'Vehicle';

function getInitials(firstName, lastName) {
  return `${(firstName || '').charAt(0)}${(lastName || '').charAt(0)}`.toUpperCase() || '?';
}

export default function AccountCreationDialog({ open, onOpenChange, onAccountCreated }) {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();

  const entityType = activeProfile?.profile_type || 'personal';

  const { data: library = [], isLoading: libraryLoading } = useQuery({
    queryKey: ['account-templates-library', entityType],
    queryFn: () => getAccountTemplatesLibrary(entityType),
    enabled: !!open,
    staleTime: 5 * 60 * 1000,
  });

  const { data: householdPeople } = useHouseholdPeople(activeProfile?.id, { enabled: !!open });
  const { data: children = [] } = useQuery({
    queryKey: ['child-profiles-for-wizard', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('child_profiles')
        .select('id, child_name, display_name, avatar_url, avatar_color, avatar_emoji')
        .eq('parent_profile_id', activeProfile.id)
        .order('child_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!open && !!activeProfile?.id,
  });

  const [selectedRootAccountNumber, setSelectedRootAccountNumber] = useState(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [displayName, setDisplayName] = useState('');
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

  const selectedRoot = useMemo(
    () => library.find(r => r.account_number === selectedRootAccountNumber) || null,
    [library, selectedRootAccountNumber]
  );

  const selectedTemplate = useMemo(
    () => selectedRoot?.templates?.find(t => t.id === selectedTemplateId) || null,
    [selectedRoot, selectedTemplateId]
  );

  const isVehicle = selectedRoot?.sub_type === VEHICLE_TYPE && selectedRoot?.section === 'assets';
  const isProperty = selectedRoot?.sub_type === PROPERTY_TYPE && selectedRoot?.section === 'assets';
  const isAssetOrLiability = selectedRoot?.section === 'assets' || selectedRoot?.section === 'liabilities';
  const showBalanceField = isAssetOrLiability;
  const showLoanToggle = isVehicle || isProperty;

  useEffect(() => {
    if (selectedTemplate) {
      setDisplayName(selectedTemplate.default_display_name || selectedRoot?.default_display_name || '');
      setIcon(selectedTemplate.default_icon || selectedRoot?.default_icon || null);
      setColor(selectedTemplate.default_color || selectedRoot?.default_color || null);
    } else if (selectedRoot) {
      setDisplayName(selectedRoot.default_display_name || '');
      setIcon(selectedRoot.default_icon || null);
      setColor(selectedRoot.default_color || null);
    }
  }, [selectedTemplate, selectedRoot]);

  const resetForm = () => {
    setSelectedRootAccountNumber(null);
    setSelectedTemplateId(null);
    setDisplayName('');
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
  };

  useEffect(() => {
    if (!open) resetForm();
  }, [open]);

  const groupedLibrary = useMemo(() => {
    const grouped = {};
    for (const root of library) {
      const section = root.section || 'other';
      if (!grouped[section]) grouped[section] = [];
      grouped[section].push(root);
    }
    return SECTION_ORDER
      .filter(s => grouped[s] && grouped[s].length > 0)
      .map(s => ({ section: s, label: SECTION_LABELS[s] || s, roots: grouped[s] }));
  }, [library]);

  const canSubmit = () => {
    if (!selectedRootAccountNumber) return false;
    if (!displayName.trim()) return false;
    if (showBalanceField && openingBalance == null) return false;
    if (hasLoan && !loanInstitution.trim()) return false;
    if (hasLoan && loanBalance == null) return false;
    return true;
  };

  const findLoanTemplate = (rootAccountNumber) => {
    if (isVehicle) {
      return library.find(r => r.sub_type === 'Auto Loan' && r.section === 'liabilities');
    }
    if (isProperty) {
      return library.find(r => r.sub_type === 'Mortgage' && r.section === 'liabilities');
    }
    return null;
  };

  const handleSubmit = async () => {
    if (!canSubmit()) return;
    setIsSubmitting(true);
    try {
      const profileId = activeProfile.id;
      const templateAccountNumber = selectedRootAccountNumber;

      const accountId = await activateTemplateAccount(profileId, templateAccountNumber, {
        displayName: displayName.trim(),
        initialBalance: showBalanceField ? parseFloat(openingBalance) || 0 : null,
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

        if (isVehicle || isProperty) {
          const notes = {};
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
          const loanTemplate = findLoanTemplate(templateAccountNumber);
          if (loanTemplate) {
            const loanAccountId = await activateTemplateAccount(profileId, loanTemplate.account_number, {
              displayName: `${loanInstitution.trim()} ${isVehicle ? 'Auto Loan' : 'Mortgage'}`,
              initialBalance: parseFloat(loanBalance) || 0,
              institutionName: loanInstitution.trim() || null,
              openingBalanceDate: loanStartDate || null,
              ownerTag: ownerTag !== 'household' ? ownerTag : null,
              templateId: loanTemplate.templates?.[0]?.id || null,
            });

            if (loanAccountId) {
              const loanUpdates = {};
              if (loanInterestRate) loanUpdates.interest_rate = parseFloat(loanInterestRate) || null;
              if (loanMonthlyPayment) loanUpdates.monthly_payment = parseFloat(loanMonthlyPayment) || null;
              if (Object.keys(loanUpdates).length > 0) {
                await supabase.from('user_chart_of_accounts').update(loanUpdates).eq('id', loanAccountId);
              }
            }
          }
        }
      }

      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });

      toast.success('Account created successfully');
      onAccountCreated?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(err.message || 'Failed to create account');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChildSelect = (child) => {
    const childName = child.display_name || child.child_name;
    setOwnerTag(childName);
    setIsCustodial(true);
  };

  const owner = householdPeople?.owner;
  const member = householdPeople?.member;
  const ownerSelected = ownerTag === (owner?.name || 'owner');
  const memberSelected = ownerTag === (member?.name || 'member');

  const SelectedIcon = getIconComponent(icon);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[560px] max-w-[90vw] p-0">
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle className="text-lg">New Account</DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[70vh]">
          <div className="px-5 pb-5 space-y-4">
            {/* Account Type Dropdown */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Account Type</Label>
              <Select
                value={selectedRootAccountNumber?.toString() || ''}
                onValueChange={(val) => {
                  setSelectedRootAccountNumber(parseInt(val));
                  setSelectedTemplateId(null);
                }}
              >
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Select account type..." />
                </SelectTrigger>
                <SelectContent>
                  {groupedLibrary.map(group => (
                    <React.Fragment key={group.section}>
                      <div className="px-2 py-1 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        {group.label}
                      </div>
                      {group.roots.map(root => (
                        <SelectItem key={root.account_number} value={root.account_number.toString()}>
                          <div className="flex items-center gap-2">
                            <div
                              className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                              style={{ backgroundColor: root.default_color || '#7B8A8E' }}
                            >
                              {(() => {
                                const Icon = getIconComponent(root.default_icon);
                                return <Icon className="w-3.5 h-3.5 text-white" />;
                              })()}
                            </div>
                            <span>{root.default_display_name}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </React.Fragment>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Template Variant Dropdown (only if root has multiple templates) */}
            {selectedRoot && selectedRoot.templates && selectedRoot.templates.length > 1 && (
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Account Detail</Label>
                <Select
                  value={selectedTemplateId || ''}
                  onValueChange={(val) => setSelectedTemplateId(val || null)}
                >
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Select type..." />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedRoot.templates.map(t => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.default_display_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Display Name */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Display Name</Label>
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Account name..."
                className="h-10"
              />
            </div>

            {/* Institution + Last 4 */}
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

            {/* Opening Balance */}
            {showBalanceField && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium">
                    {selectedRoot?.section === 'liabilities' ? 'Current Balance' : 'Opening Balance'}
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

            {/* Vehicle Fields */}
            {isVehicle && (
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
            {isProperty && (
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

            {/* Appearance Picker */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Appearance</Label>
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: color || '#52A5CE' }}
                >
                  <SelectedIcon className="w-5 h-5 text-white" />
                </div>
                <AppearancePicker
                  color={color}
                  icon={icon}
                  onColorChange={setColor}
                  onIconChange={setIcon}
                  inline
                  useTabs
                  showPreview={false}
                />
              </div>
            </div>

            {/* Ownership */}
            <div className="space-y-3 border-t pt-3">
              {!isCustodial && (owner || member) && (
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium">Ownership</Label>
                  <p className="text-xs text-slate-500">Who owns this account?</p>
                  <div className="flex items-center gap-3 pt-1">
                    {owner && (
                      <button type="button" onClick={() => setOwnerTag(owner.name)} className="group flex flex-col items-center gap-1">
                        <Avatar className={`h-10 w-10 transition-all ${ownerSelected ? 'ring-2 ring-blue-500' : 'ring-2 ring-transparent opacity-40'}`}>
                          <AvatarImage src={owner.avatarUrl} alt={owner.name} />
                          <AvatarFallback className="text-xs bg-blue-100 text-blue-700 font-medium">{getInitials(owner.firstName, owner.lastName)}</AvatarFallback>
                        </Avatar>
                        <span className="text-xs text-slate-600">{owner.firstName || owner.name}</span>
                      </button>
                    )}
                    {member && (
                      <button type="button" onClick={() => setOwnerTag(member.name)} className="group flex flex-col items-center gap-1">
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

              {!isCustodial && (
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
            </div>
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-5 py-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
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
                Create Account
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
