import React, { useState, useMemo } from 'react';
import { getIconComponent } from '@/components/utils/iconMapper';
import {
  SECTIONS,
  HELP_TEXT,
  getSectionChoices,
  getSectionConfig,
  CATCH_ALL_TEMPLATES,
  BUSINESS_EXPENSE_CONFIG,
  LOAN_TEMPLATES,
  ASSET_TEMPLATES,
} from '@/utils/accountWizardConfig';
import { ChevronLeft, HelpCircle, Briefcase } from 'lucide-react';

const SECTION_BG = {
  asset: 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200',
  liability: 'bg-rose-50 hover:bg-rose-100 border-rose-200',
  income: 'bg-blue-50 hover:bg-blue-100 border-blue-200',
  expense: 'bg-amber-50 hover:bg-amber-100 border-amber-200',
};

const SECTION_ICON_BG = {
  asset: 'bg-emerald-500',
  liability: 'bg-rose-500',
  income: 'bg-blue-500',
  expense: 'bg-amber-500',
};

const SECTION_TEXT = {
  asset: 'text-emerald-700',
  liability: 'text-rose-700',
  income: 'text-blue-700',
  expense: 'text-amber-700',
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

  const applyChoice = (choice) => {
    const section = choice.section || selectedSection;
    onSelect({
      section,
      accountNumber: choice.accountNumber,
      subOrder: choice.subOrder,
      templateId: choice.templateId,
      subType: choice.subType,
      accountType: getRootAccountType(library, section, choice.accountNumber),
    });
  };

  const applyRefinement = (refinement) => {
    const section = selectedSection;
    onSelect({
      section,
      accountNumber: refinement.accountNumber,
      subOrder: refinement.subOrder,
      templateId: refinement.templateId,
      subType: refinement.subType,
      accountType: getRootAccountType(library, section, refinement.accountNumber),
    });
  };

  const applyCatchAll = () => {
    const section = selectedSection;
    const catchAll = CATCH_ALL_TEMPLATES[section];
    if (!catchAll) return;
    onSelect({
      section,
      accountNumber: catchAll.accountNumber,
      subOrder: catchAll.subOrder,
      templateId: catchAll.templateId,
      subType: catchAll.subType,
      accountType: getRootAccountType(library, section, catchAll.accountNumber),
    });
  };

  const applyExpenseTemplate = (group, template) => {
    onSelect({
      section: 'expense',
      accountNumber: group.accountNumber,
      subOrder: template.subOrder,
      templateId: template.templateId,
      subType: group.label,
      accountType: 'Personal Expense',
    });
  };

  const applyBusinessExpense = (isReimbursable) => {
    const config = isReimbursable ? BUSINESS_EXPENSE_CONFIG.reimbursable : BUSINESS_EXPENSE_CONFIG.nonReimbursable;
    onSelect({
      section: config.section,
      accountNumber: config.accountNumber,
      subOrder: config.subOrder,
      templateId: config.templateId,
      subType: config.subType,
      accountType: getRootAccountType(library, config.section, config.accountNumber),
    });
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
      onSelect({
        section: 'liability',
        accountNumber: pendingChoice.accountNumber,
        subOrder: pendingChoice.subOrder,
        templateId: pendingChoice.templateId,
        subType: pendingChoice.subType,
        accountType: getRootAccountType(library, 'liability', pendingChoice.accountNumber),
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
        <div className="flex items-start gap-1.5 px-1">
          <HelpCircle className="h-3.5 w-3.5 text-slate-400 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-slate-400 leading-snug">{HELP_TEXT}</p>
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
            className="flex-1 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700 transition-all hover:bg-emerald-100"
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
            className="flex-1 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700 transition-all hover:bg-emerald-100"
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
          <span className="text-sm font-semibold text-amber-700">For my business</span>
        </div>
        <p className="text-sm text-slate-600">Will your business pay you back?</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => applyBusinessExpense(true)}
            className="flex-1 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700 transition-all hover:bg-emerald-100"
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

  return null;
}

function ExpenseList({ expenseGroups, expandedGroup, setExpandedGroup, onSelect, onBusinessSelect }) {
  return (
    <div className="space-y-1.5">
      {/* Special: For my business */}
      <button
        type="button"
        onClick={onBusinessSelect}
        className="flex w-full items-center gap-3 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2.5 text-left transition-all hover:border-violet-300 hover:bg-violet-100"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100">
          <Briefcase className="h-4 w-4 text-violet-600" />
        </div>
        <span className="text-sm font-medium text-violet-700 flex-1">For my business</span>
        <ChevronLeft className="h-4 w-4 text-violet-300 rotate-180" />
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
