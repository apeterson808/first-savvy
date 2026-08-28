export const SECTION_LABELS = {
  assets: 'Assets',
  liabilities: 'Liabilities',
  equity: 'Equity',
  revenue: 'Income',
  expenses: 'Expenses',
  cogs: 'Cost of Goods Sold',
};

export const SECTION_ORDER = ['assets', 'liabilities', 'equity', 'revenue', 'expenses', 'cogs'];

export const VEHICLE_SUB_TYPE = 'Vehicle & Valuables';
export const REAL_ESTATE_SUB_TYPE = 'Real Estate';

export function buildCascade(library) {
  if (!library || library.length === 0) return { sections: [] };

  const sectionsMap = {};
  for (const root of library) {
    const section = root.section || 'other';
    if (!sectionsMap[section]) {
      sectionsMap[section] = {
        value: section,
        label: SECTION_LABELS[section] || section,
        accountTypesMap: {},
      };
    }
    const accountType = root.account_type || 'Uncategorized';
    if (!sectionsMap[section].accountTypesMap[accountType]) {
      sectionsMap[section].accountTypesMap[accountType] = {
        value: accountType,
        label: accountType,
        detailTypesMap: {},
      };
    }
    const detailType = root.sub_type || accountType;
    const templates = root.templates || [];
    if (!sectionsMap[section].accountTypesMap[accountType].detailTypesMap[detailType]) {
      sectionsMap[section].accountTypesMap[accountType].detailTypesMap[detailType] = {
        value: detailType,
        label: detailType,
        rootAccountNumber: root.account_number,
        templates: [],
        rootData: root,
      };
    }
    if (templates.length > 0) {
      sectionsMap[section].accountTypesMap[accountType].detailTypesMap[detailType].templates.push(...templates);
    } else {
      sectionsMap[section].accountTypesMap[accountType].detailTypesMap[detailType].templates.push({
        id: null,
        default_display_name: root.default_display_name,
        default_icon: root.default_icon,
        default_color: root.default_color,
      });
    }
  }

  const sections = SECTION_ORDER
    .filter(s => sectionsMap[s])
    .map(s => {
      const sec = sectionsMap[s];
      const accountTypes = Object.values(sec.accountTypesMap)
        .sort((a, b) => a.label.localeCompare(b.label))
        .map(at => {
          const detailTypes = Object.values(at.detailTypesMap)
            .sort((a, b) => a.label.localeCompare(b.label))
            .map(dt => ({
              ...dt,
              templates: dt.templates.sort((a, b) => (a.sub_order || 0) - (b.sub_order || 0)),
            }));
          return { value: at.value, label: at.label, detailTypes };
        });
      return { value: sec.value, label: sec.label, accountTypes };
    });

  return { sections };
}

export function findDetailType(cascade, sectionValue, accountTypeValue, detailTypeValue) {
  const section = cascade.sections.find(s => s.value === sectionValue);
  if (!section) return null;
  const accountType = section.accountTypes.find(at => at.value === accountTypeValue);
  if (!accountType) return null;
  return accountType.detailTypes.find(dt => dt.value === detailTypeValue) || null;
}

export function isDuplicateName(name, existingAccounts) {
  if (!name || !name.trim()) return false;
  const normalized = name.trim().toLowerCase();
  return (existingAccounts || []).some(acc => {
    const existingName = (acc.display_name || acc.effective_display_name || acc.name || '').trim().toLowerCase();
    return existingName === normalized;
  });
}
