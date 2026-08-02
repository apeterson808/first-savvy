import React, { useState, useRef } from 'react';
import { Search, X, Check, ChefHat, Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import RecipeDialog from './RecipeDialog';

const MEAL_TYPE_LABELS = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

// Tab definitions — each tab shows recipes matching these meal_type values or tags
const TABS = [
  { key: 'entree',     label: 'Entree',     filter: r => r.meal_type === 'entree' || r.meal_type === 'versatile' },
  { key: 'side',       label: 'Sides',      filter: r => r.meal_type === 'side' || r.meal_type === 'versatile' },
  { key: 'appetizer',  label: 'Appetizers', filter: r => r.tags?.includes('appetizer') },
];

function SelectableRow({ name, checked, onToggle }) {
  return (
    <button
      onClick={onToggle}
      className={cn(
        'w-full flex items-center justify-between px-4 py-3 border-b last:border-b-0 transition-colors text-left',
        checked ? 'bg-primary/5' : 'hover:bg-muted/40'
      )}
    >
      <span className={cn('text-sm', checked ? 'font-semibold text-foreground' : 'text-foreground')}>
        {name}
      </span>
      <div className={cn(
        'w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors',
        checked ? 'bg-primary border-primary' : 'border-muted-foreground/30'
      )}>
        {checked && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
      </div>
    </button>
  );
}

export default function MealPickerPanel({
  date,
  mealType,
  recipes = [],
  existingEntry,
  onSelect,
  onCustom,
  onRemove,
  onClose,
  onAddRecipe,
  hideHeader = false,
}) {
  const [activeTab, setActiveTab] = useState(0);
  const [searches, setSearches] = useState({ 0: '', 1: '', 2: '' });

  // Multi-select state: selected entrees & sides/appetizers
  const initEntrees = () => {
    if (!existingEntry) return [];
    const ids = [];
    if (existingEntry.recipe_id) ids.push(existingEntry.recipe_id);
    return ids;
  };
  const initSides = () => (existingEntry?.sides || []).map(s => s.recipe_id ? s.recipe_id : `__custom__${s.custom_name}`);

  const [selectedEntrees, setSelectedEntrees] = useState(initEntrees);
  const [selectedSides, setSelectedSides] = useState(initSides);

  const [adding, setAdding] = useState(false);
  const [recipeDialogOpen, setRecipeDialogOpen] = useState(false);
  const [prefillRecipe, setPrefillRecipe] = useState(null);

  const scrollRef = useRef(null);

  const dateLabel = date instanceof Date ? format(date, 'EEE, MMM d') : format(parseISO(date), 'EEE, MMM d');

  const search = searches[activeTab] || '';
  const tab = TABS[activeTab];

  const filteredRecipes = recipes
    .filter(tab.filter)
    .filter(r => !search || r.name.toLowerCase().includes(search.toLowerCase()));

  const isEntreeTab = activeTab === 0;

  const toggleEntree = (id) => {
    setSelectedEntrees(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSide = (id) => {
    setSelectedSides(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleQuickAdd = () => {
    const name = search.trim();
    if (!name || !onAddRecipe) return;
    setPrefillRecipe({
      name,
      meal_type: isEntreeTab ? 'entree' : 'side',
    });
    setRecipeDialogOpen(true);
  };

  const handleRecipeSave = async (data) => {
    const recipe = await onAddRecipe(data);
    if (isEntreeTab) {
      setSelectedEntrees(prev => [...prev, recipe.id]);
    } else {
      setSelectedSides(prev => [...prev, recipe.id]);
    }
    setSearches(prev => ({ ...prev, [activeTab]: '' }));
    setRecipeDialogOpen(false);
    setPrefillRecipe(null);
  };

  const handleDone = () => {
    const entreeRecipes = recipes.filter(r => selectedEntrees.includes(r.id));
    const sideRecipes = recipes.filter(r => selectedSides.includes(r.id));

    const primaryEntree = entreeRecipes[0] || null;
    const extraEntrees = entreeRecipes.slice(1);

    const sides = [
      ...extraEntrees.map(r => ({ recipe_id: r.id, custom_name: r.name })),
      ...sideRecipes.map(r => ({ recipe_id: r.id, custom_name: r.name })),
      // carry over existing custom sides that aren't recipe-backed
      ...(existingEntry?.sides || []).filter(s => !s.recipe_id && !selectedSides.includes(`__custom__${s.custom_name}`)),
    ];

    if (primaryEntree) {
      onSelect({
        recipe_id: primaryEntree.id,
        custom_meal_name: '',
        sides,
      });
    } else {
      onSelect({
        recipe_id: null,
        custom_meal_name: '',
        sides,
      });
    }
    onClose();
  };

  const handleClear = () => {
    if (existingEntry?.id) onRemove?.(existingEntry.id);
    setSelectedEntrees([]);
    setSelectedSides([]);
  };

  // Build summary text for header
  const allSelectedRecipes = [
    ...recipes.filter(r => selectedEntrees.includes(r.id)),
    ...recipes.filter(r => selectedSides.includes(r.id)),
  ];
  const hasSelections = allSelectedRecipes.length > 0;
  const summaryText = allSelectedRecipes.map(r => r.name).join(', ');

  const handleTabChange = (i) => {
    setActiveTab(i);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      {!hideHeader && (
        <div className="px-4 pt-4 pb-3 border-b shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-0.5">
                {MEAL_TYPE_LABELS[mealType]} · {dateLabel}
              </p>
              {hasSelections ? (
                <div className="flex items-start gap-2">
                  <p className="text-sm font-semibold text-foreground leading-snug flex-1 min-w-0">
                    {summaryText}
                  </p>
                </div>
              ) : (
                <p className="text-base font-semibold text-foreground">Plan this meal</p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {hasSelections && (
                <Button size="sm" className="h-7 px-3 text-xs" onClick={handleDone}>
                  Done
                </Button>
              )}
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
          {(hasSelections || existingEntry?.recipe_id || existingEntry?.custom_meal_name) && (
            <button
              className="text-xs text-destructive/70 hover:text-destructive mt-1 transition-colors"
              onClick={handleClear}
            >
              Clear meal
            </button>
          )}
        </div>
      )}

      {/* Swipeable tab bar */}
      <div className="flex border-b shrink-0 overflow-x-auto scrollbar-none">
        {TABS.map((tab, i) => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(i)}
            className={cn(
              'flex-1 min-w-[80px] px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
              activeTab === i
                ? 'border-b-2 border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {tab.label}
            {/* Show count badge if items selected in this tab */}
            {(() => {
              const count = i === 0
                ? selectedEntrees.length
                : selectedSides.filter(id => {
                    const r = recipes.find(r => r.id === id);
                    return r && TABS[i].filter(r);
                  }).length;
              return count > 0 ? (
                <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                  {count}
                </span>
              ) : null;
            })()}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="px-4 py-2.5 border-b shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearches(prev => ({ ...prev, [activeTab]: e.target.value }))}
            placeholder={`Search ${tab.label.toLowerCase()}...`}
            className="pl-9 h-9"
          />
        </div>
      </div>

      {/* Recipe list — capped at 7 rows (~336px) */}
      <div className="overflow-y-auto" style={{ maxHeight: '336px' }} ref={scrollRef}>
        {filteredRecipes.length === 0 && !search ? (
          <div className="flex flex-col items-center justify-center py-12 text-center px-4">
            <ChefHat className="w-8 h-8 mb-2 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">
              {`No ${tab.label.toLowerCase()} yet`}
            </p>
          </div>
        ) : (
          <div>
            {search.trim() && filteredRecipes.every(r => r.name.toLowerCase() !== search.trim().toLowerCase()) && onAddRecipe && (
              <button
                onClick={handleQuickAdd}
                disabled={adding}
                className="w-full flex items-center gap-2.5 px-4 py-3 border-b bg-primary/5 hover:bg-primary/10 transition-colors text-left"
              >
                <div className="w-5 h-5 rounded-full border-2 border-primary bg-primary flex items-center justify-center shrink-0">
                  <Plus className="w-3 h-3 text-white" strokeWidth={3} />
                </div>
                <span className="text-sm font-medium text-primary">
                  {adding ? 'Adding...' : `Add "${search.trim()}"`}
                </span>
              </button>
            )}
            {filteredRecipes.map(recipe => {
              const checked = isEntreeTab
                ? selectedEntrees.includes(recipe.id)
                : selectedSides.includes(recipe.id);
              return (
                <SelectableRow
                  key={recipe.id}
                  name={recipe.name}
                  checked={checked}
                  onToggle={() => isEntreeTab ? toggleEntree(recipe.id) : toggleSide(recipe.id)}
                />
              );
            })}
          </div>
        )}

      </div>

      <RecipeDialog
        open={recipeDialogOpen}
        onOpenChange={(v) => { setRecipeDialogOpen(v); if (!v) setPrefillRecipe(null); }}
        recipe={prefillRecipe}
        onSave={handleRecipeSave}
      />
    </div>
  );
}
