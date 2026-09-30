import React, { useState, useMemo } from 'react';
import { getIconComponent } from '@/components/utils/iconMapper';
import { Input } from '@/components/ui/input';
import InlineAppearancePicker from '@/components/common/InlineAppearancePicker';
import {
  SECTIONS,
  getSectionChoices,
  getSectionConfig,
  CATCH_ALL_TEMPLATES,
  BUSINESS_EXPENSE_CONFIG,
  LOAN_TEMPLATES,
  ASSET_TEMPLATES,
} from '@/utils/accountWizardConfig';
import { ChevronLeft, HelpCircle, Briefcase, Check } from 'lucide-react';

const SECTION_BG = {
  asset: 'bg-soft-green/15 hover:bg-soft-green/25 border-soft-green/30',
  liability: 'bg-dusty-rose/15 hover:bg-dusty-rose/25 border-dusty-rose/30',
  income: 'bg-light-blue/30 hover:bg-light-blue/50 border-light-blue/40',
  expense: 'bg-peach/20 hover:bg-peach/35 border-peach/40',
};

const SECTION_ICON_BG = {
  asset: 'bg-forest-green',
  liability: 'bg-burgundy',
  income: 'bg-sky-blue',
  expense: 'bg-terracotta',
};

const SECTION_TEXT = {
  asset: 'text-forest-green',
  liability: 'text-burgundy',
  income: 'text-sky-blue',
  expense: 'text-terracotta',
};

/**
 * @typedef {Object} WizardSelection
 * @property {string} section - 'asset' | 'liability' | 'income' | 'expense'
 * @property {number} accountNumber - root account number
 * @property {number} subOrder - template sub_order
 * @property {string} templateId - template UUID
 * @property {string} subType - sub_type label
 * @property {string} accountType - account_type from root
 * @property {Object|null} linkedAsset - when a loan should also create a linked asset
 * @property {Object|null} linkedLoan - when an asset should also create a linked loan
 * @property {boolean} isRentalBlocked - when property is a rental (don't create)
 */

/**
 * Build the dynamic expense list from the library data already loaded by the dialog.
 * Groups templates by their parent account (sub_type).
 * @param {Array} library - the full library from getAccountTemplatesLibrary
 * @returns {Array} array of groups: { label, accountNumber, templates: [{subOrder, templateId, displayName}] }
 */
function buildExpenseGroups(library) {
  const expenseRoots = (library || []).filter(r => r.section === 'expense');
  const groups = [];
  for (const root of expenseRoots) {
    const templates = root.templates || [];
    if (templates.length === 0) {
      groups.push({
        label: root.sub_type || root.default_display_name,
        accountNumber: root.account_number,
        templates: [{
          subOrder: 1,
          templateId: null,
          displayName: root.default_display_name,
        }],
      });
    } else {
      groups.push({
        label: root.sub_type || root.default_display_name,
        accountNumber: root.account_number,
        templates: templates.map(t => ({
          subOrder: t.sub_order,
          templateId: t.id,
          displayName: t.default_display_name,
        })),
      });
    }
  }
  return groups;
}

/**
 * @param {Object} props
 * @param {Array} props.library - full template library from getAccountTemplatesLibrary
 * @param {(selection: WizardSelection) => void} props.onSelect - called when user picks a type
 * @param {() => void} props.onSkip - called when user wants to use Advanced details instead
 */
export default function AccountWizard({ library, onSelect, onSkip }) {
  const [view, setView] = useState('buttons'); // 'buttons' | 'list' | 'refinement' | 'rental_question' | 'loan_question' | 'business_question'
  const [selectedSection, setSelectedSection] = useState(null);
  const [pendingChoice, setPendingChoice] = useState(null);
  const [expandedGroup, setExpandedGroup] = useState(null);

  const expenseGroups = useMemo(() => buildExpenseGroups(library), [library]);

  const handleSectionSelect = (section) => {
    if (section === 'expense') {
      setSelectedSection(section);
      setView('list');
    } else {
      setSelectedSection(section);
      setView('list');
    }
  };

  const handleChoiceSelect = (choice) => {
    // Check if this choice has a refinement step
    if (choice.refinement) {
      setPendingChoice(choice);
      setView('refinement');
      return;
    }

    // Check if this is a property -- ask rental question
    if (choice.key === 'property') {
      setPendingChoice(choice);
      setView('rental_question');
      return;
    }

    // Check if this is a mortgage or auto loan -- ask if they want to add the asset too
    if (choice.askAddAsset) {
      setPendingChoice(choice);
      setView('loan_question');
      return;
    }

    // Direct selection
    applyChoice(choice);
  };

  const getLibraryRoot = (choice) => (
    (library || []).find(root => (
      root.account_number === choice.accountNumber &&
      root.section === (choice.section || selectedSection)
    )) || null
  );

  const getLibraryTemplates = (choice) => {
    const root = getLibraryRoot(choice);
    if (!root) return [];
    if (root.templates?.length) return root.templates;
    return [{
      id: null,
      sub_order: choice.subOrder || 1,
      default_display_name: root.default_display_name,
      default_icon: root.default_icon,
      default_color: root.default_color,
    }];
  };

  const openTemplatePicker = (choice) => {
    const templates = getLibraryTemplates(choice);
    const selectedTemplate = templates.find(template => template.id === choice.templateId) || templates[0];
    setPendingChoice({
      ...choice,
      section: choice.section || selectedSection,
      templates,
      selectedTemplate,
      customDisplayName: selectedTemplate?.default_display_name || choice.label || '',
      customIcon: selectedTemplate?.default_icon || getLibraryRoot(choice)?.default_icon || choice.icon,
      customColor: selectedTemplate?.default_color || getLibraryRoot(choice)?.default_color || null,
    });
    setView('template_picker');
  };

  const applyChoice = (choice) => {
    openTemplatePicker(choice);
  };

  const applyRefinement = (refinement) => {
    openTemplatePicker(refinement);
  };

  const applyCatchAll = () => {
    const section = selectedSection;
    const catchAll = CATCH_ALL_TEMPLATES[section];
    if (!catchAll) return;
    openTemplatePicker(catchAll);
  };

  const applyExpenseTemplate = (group, template) => {
    openTemplatePicker({
      accountNumber: group.accountNumber,
      subOrder: template.subOrder,
      templateId: template.templateId,
      subType: group.label,
      section: 'expense',
    });
  };

  const applyBusinessExpense = (isReimbursable) => {
    const config = isReimbursable ? BUSINESS_EXPENSE_CONFIG.reimbursable : BUSINESS_EXPENSE_CONFIG.nonReimbursable;
    openTemplatePicker(config);
  };

  const handleRentalAnswer = (isRental) => {
    if (isRental) {
      // Don't create -- show note and go back
      setView('rental_note');
      return;
    }
    // Proceed with property
    applyChoice(pendingChoice);
  };

  const handleLoanAddAsset = (addAsset) => {
    if (addAsset && pendingChoice?.askAddAsset) {
      const assetTemplate = ASSET_TEMPLATES[pendingChoice.askAddAsset];
      openTemplatePicker({
        ...pendingChoice,
        section: 'liability',
        linkedAsset: {
          section: 'asset',
          accountNumber: assetTemplate.accountNumber,
          subOrder: assetTemplate.subOrder,
          templateId: assetTemplate.templateId,
          subType: assetTemplate.subType,
          accountType: getRootAccountType(library, 'asset', assetTemplate.accountNumber),
        },
      });
    } else {
      applyChoice(pendingChoice);
    }
  };

  const handleBack = () => {
    if (view === 'template_picker') {
      setView('list');
      setPendingChoice(null);
      return;
    }
    if (view === 'list' || view === 'refinement' || view === 'rental_question' || view === 'loan_question' || view === 'business_question' || view === 'rental_note') {
      setView('buttons');
      setSelectedSection(null);
      setPendingChoice(null);
    }
  };

  const handleBackToList = () => {
    setView('list');
    setPendingChoice(null);
  };

  // Render: Four buttons
  if (view === 'buttons') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          {SECTIONS.map(s => {
            const Icon = getIconComponent(s.icon);
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => handleSectionSelect(s.value)}
                className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all ${SECTION_BG[s.value]}`}
              >
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${SECTION_ICON_BG[s.value]}`}>
                  <Icon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className={`text-sm font-semibold ${SECTION_TEXT[s.value]}`}>{s.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5 leading-snug">{s.hint}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Render: Sub-choice list
  if (view === 'list') {
    const sectionConfig = getSectionConfig(selectedSection);
    const choices = getSectionChoices(selectedSection);
    const Icon = sectionConfig ? getIconComponent(sectionConfig.icon) : null;

    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 pb-2 border-b">
          <button type="button" onClick={handleBack} className="text-slate-400 hover:text-slate-600">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            {Icon && (
              <div className={`flex h-6 w-6 items-center justify-center rounded ${SECTION_ICON_BG[selectedSection]}`}>
                <Icon className="h-3.5 w-3.5 text-white" />
              </div>
            )}
            <span className={`text-sm font-semibold ${SECTION_TEXT[selectedSection]}`}>{sectionConfig?.label}</span>
          </div>
        </div>

        {selectedSection === 'expense' ? (
          <ExpenseList
            expenseGroups={expenseGroups}
            expandedGroup={expandedGroup}
            setExpandedGroup={setExpandedGroup}
            onSelect={applyExpenseTemplate}
            onBusinessSelect={() => setView('business_question')}
          />
        ) : (
          <div className="space-y-1.5">
            {choices?.map(choice => {
              const ChoiceIcon = getIconComponent(choice.icon);
              return (
                <button
                  key={choice.key}
                  type="button"
                  onClick={() => handleChoiceSelect(choice)}
                  className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition-all hover:border-slate-300 hover:bg-slate-50"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100">
                    <ChoiceIcon className="h-4 w-4 text-slate-600" />
                  </div>
                  <span className="text-sm font-medium text-slate-700 flex-1">{choice.label}</span>
                  <ChevronLeft className="h-4 w-4 text-slate-300 rotate-180" />
                </button>
              );
            })}
          </div>
        )}

        <button type="button" onClick={applyCatchAll} className="text-xs text-blue-600 hover:text-blue-700 font-medium pt-1">
          Not sure
        </button>
      </div>
    );
  }

  // Render: Refinement (e.g., bank account -> checking/savings)
  if (view === 'refinement' && pendingChoice?.refinement) {
    const sectionConfig = getSectionConfig(selectedSection);
    const Icon = sectionConfig ? getIconComponent(sectionConfig.icon) : null;
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 pb-2 border-b">
          <button type="button" onClick={handleBackToList} className="text-slate-400 hover:text-slate-600">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            {Icon && (
              <div className={`flex h-6 w-6 items-center justify-center rounded ${SECTION_ICON_BG[selectedSection]}`}>
                <Icon className="h-3.5 w-3.5 text-white" />
              </div>
            )}
            <span className={`text-sm font-semibold ${SECTION_TEXT[selectedSection]}`}>{pendingChoice.label}</span>
          </div>
        </div>
        <div className="space-y-1.5">
          {pendingChoice.refinement.map(ref => (
            <button
              key={ref.label}
              type="button"
              onClick={() => applyRefinement(ref)}
              className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition-all hover:border-slate-300 hover:bg-slate-50"
            >
              <span className="text-sm font-medium text-slate-700 flex-1">{ref.label}</span>
              <ChevronLeft className="h-4 w-4 text-slate-300 rotate-180" />
            </button>
          ))}
        </div>
        <button type="button" onClick={applyCatchAll} className="text-xs text-blue-600 hover:text-blue-700 font-medium pt-1">
          Not sure
        </button>
      </div>
    );
  }

  // Render: Rental question
  if (view === 'rental_question') {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b">
          <button type="button" onClick={handleBackToList} className="text-slate-400 hover:text-slate-600">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-slate-700">A home or property I own</span>
        </div>
        <p className="text-sm text-slate-600">Do you rent it out?</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => handleRentalAnswer(true)}
            className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50"
          >
            Yes
          </button>
          <button
            type="button"
            onClick={() => handleRentalAnswer(false)}
            className="flex-1 rounded-lg border border-soft-green/30 bg-soft-green/15 px-4 py-2.5 text-sm font-medium text-forest-green transition-all hover:bg-soft-green/25"
          >
            No
          </button>
        </div>
      </div>
    );
  }

  // Render: Rental note (blocked)
  if (view === 'rental_note') {
    return (
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <HelpCircle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
          <div className="space-y-2">
            <p className="text-sm text-amber-800">
              Rental properties belong in a rental property profile. Set that up first, then add the rental accounts there.
            </p>
            <button
              type="button"
              onClick={handleBack}
              className="text-sm font-medium text-amber-700 underline hover:text-amber-900"
            >
              Back to start
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render: Loan question (want to add the home/vehicle too?)
  if (view === 'loan_question' && pendingChoice) {
    const assetLabel = pendingChoice.askAddAsset === 'vehicle' ? 'vehicle' : 'home';
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b">
          <button type="button" onClick={handleBackToList} className="text-slate-400 hover:text-slate-600">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-slate-700">{pendingChoice.label}</span>
        </div>
        <p className="text-sm text-slate-600">Want to add the {assetLabel} too?</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => handleLoanAddAsset(true)}
            className="flex-1 rounded-lg border border-soft-green/30 bg-soft-green/15 px-4 py-2.5 text-sm font-medium text-forest-green transition-all hover:bg-soft-green/25"
          >
            Yes
          </button>
          <button
            type="button"
            onClick={() => handleLoanAddAsset(false)}
            className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50"
          >
            No
          </button>
        </div>
      </div>
    );
  }

  // Render: Business expense question
  if (view === 'business_question') {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b">
          <button type="button" onClick={handleBackToList} className="text-slate-400 hover:text-slate-600">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-muted-gold">For my business</span>
        </div>
        <p className="text-sm text-slate-600">Will your business pay you back?</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => applyBusinessExpense(true)}
            className="flex-1 rounded-lg border border-soft-green/30 bg-soft-green/15 px-4 py-2.5 text-sm font-medium text-forest-green transition-all hover:bg-soft-green/25"
          >
            Yes
          </button>
          <button
            type="button"
            onClick={() => applyBusinessExpense(false)}
            className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50"
          >
            No
          </button>
        </div>
      </div>
    );
  }

  // Render: Template picker (final step before confirming)
  if (view === 'template_picker' && pendingChoice) {
    const section = pendingChoice.section || selectedSection;
    const sectionConfig = getSectionConfig(section);
    const SectionIcon = sectionConfig ? getIconComponent(sectionConfig.icon) : null;
    const templates = pendingChoice.templates || [];
    const activeTemplate = pendingChoice.selectedTemplate || templates[0];

    const handleTemplateSelect = (template) => {
      setPendingChoice(prev => ({
        ...prev,
        selectedTemplate: template,
        customDisplayName: template?.default_display_name || prev.customDisplayName,
        customIcon: template?.default_icon || prev.customIcon,
        customColor: template?.default_color || prev.customColor,
      }));
    };

    const handleConfirm = () => {
      onSelect({
        section,
        accountNumber: pendingChoice.accountNumber,
        subOrder: activeTemplate?.sub_order || pendingChoice.subOrder,
        templateId: activeTemplate?.id || pendingChoice.templateId,
        subType: pendingChoice.subType,
        accountType: getRootAccountType(library, section, pendingChoice.accountNumber),
        customDisplayName: pendingChoice.customDisplayName,
        customIcon: pendingChoice.customIcon,
        customColor: pendingChoice.customColor,
        linkedAsset: pendingChoice.linkedAsset,
      });
    };

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b">
          <button type="button" onClick={handleBack} className="text-slate-400 hover:text-slate-600">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            {SectionIcon && (
              <div className={`flex h-6 w-6 items-center justify-center rounded ${SECTION_ICON_BG[section] || 'bg-slate-400'}`}>
                <SectionIcon className="h-3.5 w-3.5 text-white" />
              </div>
            )}
            <span className={`text-sm font-semibold ${SECTION_TEXT[section] || 'text-slate-700'}`}>
              {pendingChoice.label || pendingChoice.subType}
            </span>
          </div>
        </div>

        {/* Template options from COA library */}
        {templates.length > 1 && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500 mb-1">Choose a type</div>
            {templates.map(template => {
              const TemplateIcon = getIconComponent(template.default_icon || pendingChoice.customIcon);
              const isActive = activeTemplate?.id === template.id;
              return (
                <button
                  key={template.id || template.sub_order}
                  type="button"
                  onClick={() => handleTemplateSelect(template)}
                  className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-all ${
                    isActive
                      ? 'border-sky-blue/40 bg-light-blue/20'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-lg"
                    style={{ backgroundColor: template.default_color || pendingChoice.customColor || '#52A5CE' }}
                  >
                    <TemplateIcon className="h-4 w-4 text-white" />
                  </div>
                  <span className="text-sm font-medium text-slate-700 flex-1">
                    {template.default_display_name}
                  </span>
                  {isActive && <Check className="h-4 w-4 text-sky-blue" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Name + appearance */}
        <div className="space-y-2 pt-1">
          <div className="text-xs font-medium text-slate-500">Account name</div>
          <div className="flex items-center gap-2">
            <InlineAppearancePicker
              color={pendingChoice.customColor}
              icon={pendingChoice.customIcon}
              onColorChange={(c) => setPendingChoice(prev => ({ ...prev, customColor: c }))}
              onIconChange={(ic) => setPendingChoice(prev => ({ ...prev, customIcon: ic }))}
              buttonClassName="w-10 h-10"
              iconClassName="w-5 h-5"
            />
            <Input
              value={pendingChoice.customDisplayName || ''}
              onChange={(e) => setPendingChoice(prev => ({ ...prev, customDisplayName: e.target.value }))}
              placeholder="Enter account name..."
              className="flex-1"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90"
        >
          Confirm
        </button>
      </div>
    );
  }

  return null;
}

function ExpenseList({ expenseGroups, expandedGroup, setExpandedGroup, onSelect, onBusinessSelect }) {
  return (
    <div className="space-y-1.5">
      {/* Special: For my business */}
      <button
        type="button"
        onClick={onBusinessSelect}
        className="flex w-full items-center gap-3 rounded-lg border border-muted-gold/30 bg-muted-gold/10 px-3 py-2.5 text-left transition-all hover:border-muted-gold/50 hover:bg-muted-gold/20"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted-gold/20">
          <Briefcase className="h-4 w-4 text-muted-gold" />
        </div>
        <span className="text-sm font-medium text-muted-gold flex-1">For my business</span>
        <ChevronLeft className="h-4 w-4 text-muted-gold/50 rotate-180" />
      </button>

      {/* Dynamic groups from library */}
      {expenseGroups.map(group => {
        const isExpanded = expandedGroup === group.label;
        const hasMultiple = group.templates.length > 1;
        return (
          <div key={group.label}>
            {hasMultiple ? (
              <>
                <button
                  type="button"
                  onClick={() => setExpandedGroup(isExpanded ? null : group.label)}
                  className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition-all hover:border-slate-300 hover:bg-slate-50"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100">
                    <ChevronLeft className={`h-4 w-4 text-slate-400 transition-transform ${isExpanded ? '' : 'rotate-[-90deg]'}`} />
                  </div>
                  <span className="text-sm font-medium text-slate-700 flex-1">{group.label}</span>
                </button>
                {isExpanded && (
                  <div className="ml-4 mt-1 space-y-1">
                    {group.templates.map(t => (
                      <button
                        key={`${group.accountNumber}-${t.subOrder}`}
                        type="button"
                        onClick={() => onSelect(group, t)}
                        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-slate-600 transition-all hover:bg-slate-50"
                      >
                        <span className="flex-1">{t.displayName}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => onSelect(group, group.templates[0])}
                className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition-all hover:border-slate-300 hover:bg-slate-50"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100">
                  <ChevronLeft className="h-4 w-4 text-slate-300 rotate-180" />
                </div>
                <span className="text-sm font-medium text-slate-700 flex-1">{group.templates[0].displayName}</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function getRootAccountType(library, section, accountNumber) {
  const root = (library || []).find(r => r.account_number === accountNumber && r.section === section);
  return root?.account_type || '';
}
