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

function buildExpenseChoices(library) {
  const expenseRoots = (library || []).filter(r => r.section === 'expense');
  const choices = [];
  for (const root of expenseRoots) {
    const templates = root.templates || [];
    const firstTemplate = templates[0];
    choices.push({
      key: `expense_${root.account_number}`,
      label: root.sub_type || root.default_display_name,
      icon: (firstTemplate?.default_icon) || root.default_icon || 'Receipt',
      accountNumber: root.account_number,
      subOrder: firstTemplate?.sub_order || 1,
      templateId: firstTemplate?.id || null,
      subType: root.sub_type || root.default_display_name,
      section: 'expense',
    });
  }
  return choices;
}

export default function AccountWizard({ library, onSelect, onSkip }) {
  const [view, setView] = useState('buttons');
  const [selectedSection, setSelectedSection] = useState(null);
  const [pendingChoice, setPendingChoice] = useState(null);
  const expenseChoices = useMemo(() => buildExpenseChoices(library), [library]);

  const handleSectionSelect = (section) => {
    setSelectedSection(section);
    setView('list');
  };

  const handleChoiceSelect = (choice) => {
    if (choice.refinement) {
      setPendingChoice(choice);
      setView('refinement');
      return;
    }
    if (choice.key === 'property') {
      setPendingChoice(choice);
      setView('rental_question');
      return;
    }
    if (choice.askAddAsset) {
      setPendingChoice(choice);
      setView('loan_question');
      return;
    }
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
    setPendingChoice({
      ...choice,
      section: choice.section || selectedSection,
      templates,
      selectedTemplate: null,
      customDisplayName: '',
      customIcon: null,
      customColor: null,
    });
    setView('template_picker');
  };

  const applyChoice = (choice) => openTemplatePicker(choice);
  const applyRefinement = (refinement) => openTemplatePicker(refinement);

  const applyCatchAll = () => {
    const section = selectedSection;
    const catchAll = CATCH_ALL_TEMPLATES[section];
    if (!catchAll) return;
    openTemplatePicker(catchAll);
  };

  const applyBusinessExpense = (isReimbursable) => {
    const config = isReimbursable ? BUSINESS_EXPENSE_CONFIG.reimbursable : BUSINESS_EXPENSE_CONFIG.nonReimbursable;
    openTemplatePicker(config);
  };

  const handleRentalAnswer = (isRental) => {
    if (isRental) {
      setView('rental_note');
      return;
    }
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

  const BackFooter = ({ onClick, label = 'Back' }) => (
    <div className="pt-2">
      <button
        type="button"
        onClick={onClick}
        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 font-medium"
      >
        <ChevronLeft className="h-4 w-4" />
        {label}
      </button>
    </div>
  );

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
    const iconBg = SECTION_ICON_BG[selectedSection] || 'bg-slate-400';

    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 pb-2 border-b">
          <div className="flex items-center gap-2">
            {Icon && (
              <div className={`flex h-6 w-6 items-center justify-center rounded ${iconBg}`}>
                <Icon className="h-3.5 w-3.5 text-white" />
              </div>
            )}
            <span className={`text-sm font-semibold ${SECTION_TEXT[selectedSection]}`}>{sectionConfig?.label}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          {selectedSection === 'expense' && (
            <button
              type="button"
              onClick={() => setView('business_question')}
              className="flex w-full items-center gap-3 rounded-lg border border-muted-gold/30 bg-muted-gold/10 px-3 py-2.5 text-left transition-all hover:border-muted-gold/50 hover:bg-muted-gold/20"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted-gold/20">
                <Briefcase className="h-4 w-4 text-muted-gold" />
              </div>
              <span className="text-sm font-medium text-muted-gold flex-1">For my business</span>
              <ChevronLeft className="h-4 w-4 text-muted-gold/50 rotate-180" />
            </button>
          )}
          {(selectedSection === 'expense' ? expenseChoices : choices)?.map(choice => {
            const ChoiceIcon = getIconComponent(choice.icon);
            return (
              <button
                key={choice.key}
                type="button"
                onClick={() => handleChoiceSelect(choice)}
                className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition-all hover:border-slate-300 hover:bg-slate-50"
              >
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconBg}`}>
                  <ChoiceIcon className="h-4 w-4 text-white" />
                </div>
                <span className="text-sm font-medium text-slate-700 flex-1">{choice.label}</span>
                <ChevronLeft className="h-4 w-4 text-slate-300 rotate-180" />
              </button>
            );
          })}
        </div>

        <button type="button" onClick={applyCatchAll} className="text-xs text-blue-600 hover:text-blue-700 font-medium pt-1">
          Not sure
        </button>

        <BackFooter onClick={handleBack} />
      </div>
    );
  }

  // Render: Refinement
  if (view === 'refinement' && pendingChoice?.refinement) {
    const sectionConfig = getSectionConfig(selectedSection);
    const Icon = sectionConfig ? getIconComponent(sectionConfig.icon) : null;
    const iconBg = SECTION_ICON_BG[selectedSection] || 'bg-slate-400';
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 pb-2 border-b">
          <div className="flex items-center gap-2">
            {Icon && (
              <div className={`flex h-6 w-6 items-center justify-center rounded ${iconBg}`}>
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
        <BackFooter onClick={handleBackToList} />
      </div>
    );
  }

  // Render: Rental question
  if (view === 'rental_question') {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b">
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
        <BackFooter onClick={handleBackToList} />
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

  // Render: Loan question
  if (view === 'loan_question' && pendingChoice) {
    const assetLabel = pendingChoice.askAddAsset === 'vehicle' ? 'vehicle' : 'home';
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b">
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
        <BackFooter onClick={handleBackToList} />
      </div>
    );
  }

  // Render: Business expense question
  if (view === 'business_question') {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b">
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
        <BackFooter onClick={handleBackToList} />
      </div>
    );
  }

  // Render: Template picker
  if (view === 'template_picker' && pendingChoice) {
    const section = pendingChoice.section || selectedSection;
    const sectionConfig = getSectionConfig(section);
    const SectionIcon = sectionConfig ? getIconComponent(sectionConfig.icon) : null;
    const templates = pendingChoice.templates || [];
    const iconBg = SECTION_ICON_BG[section] || 'bg-slate-400';

    const fireOnSelect = (template) => {
      onSelect({
        section,
        accountNumber: pendingChoice.accountNumber,
        subOrder: template?.sub_order || pendingChoice.subOrder,
        templateId: template?.id || pendingChoice.templateId,
        subType: pendingChoice.subType,
        accountType: getRootAccountType(library, section, pendingChoice.accountNumber),
        customDisplayName: pendingChoice.customDisplayName || template?.default_display_name || '',
        customIcon: template?.default_icon || pendingChoice.customIcon,
        customColor: template?.default_color || pendingChoice.customColor,
        linkedAsset: pendingChoice.linkedAsset,
      });
    };

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b">
          <div className="flex items-center gap-2">
            {SectionIcon && (
              <div className={`flex h-6 w-6 items-center justify-center rounded ${iconBg}`}>
                <SectionIcon className="h-3.5 w-3.5 text-white" />
              </div>
            )}
            <span className={`text-sm font-semibold ${SECTION_TEXT[section] || 'text-slate-700'}`}>
              {pendingChoice.label || pendingChoice.subType}
            </span>
          </div>
        </div>

        {/* Name + appearance */}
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

        {/* Template options from COA library */}
        {templates.length > 1 && (
          <div className="space-y-1.5">
            {templates.map(template => {
              const TemplateIcon = getIconComponent(template.default_icon || pendingChoice.customIcon);
              return (
                <button
                  key={template.id || template.sub_order}
                  type="button"
                  onClick={() => fireOnSelect(template)}
                  className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition-all hover:border-slate-300 hover:bg-slate-50"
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
                </button>
              );
            })}
          </div>
        )}

        {/* Single template: show Create button */}
        {templates.length <= 1 && (
          <button
            type="button"
            onClick={() => fireOnSelect(templates[0])}
            className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90"
          >
            Create
          </button>
        )}

        <BackFooter onClick={handleBack} />
      </div>
    );
  }

  return null;
}

function getRootAccountType(library, section, accountNumber) {
  const root = (library || []).find(r => r.account_number === accountNumber && r.section === section);
  return root?.account_type || '';
}
