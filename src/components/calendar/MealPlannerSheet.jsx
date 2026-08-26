import React, { useState, useMemo } from 'react';
import { ChefHat, Plus, Search, UtensilsCrossed, Check, Pencil, Trash2 } from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import RecipeDialog from './RecipeDialog';

const MEAL_TYPES = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
];

const COURSE_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'entree', label: 'Entree' },
  { value: 'side', label: 'Side' },
  { value: 'versatile', label: 'Any course' },
];

export default function MealPlannerSheet({
  open,
  onOpenChange,
  recipes = [],
  selectedDate = null,
  initialMealType = 'dinner',
  existingEntry = null,
  onSaveMeal,
  onRemoveMeal,
  onCreateRecipe,
  onUpdateRecipe,
  onDeleteRecipe,
}) {
  const [mealType, setMealType] = useState(initialMealType);
  const [courseFilter, setCourseFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [recipeDialogOpen, setRecipeDialogOpen] = useState(false);

  // Multi-select state for entrees and sides
  const initEntrees = () => {
    if (!existingEntry?.recipe_id) return [];
    return [existingEntry.recipe_id];
  };
  const initSides = () => (existingEntry?.sides || []).map(s => s.recipe_id || `__custom__${s.custom_name}`);

  const [selectedEntrees, setSelectedEntrees] = useState(initEntrees);
  const [selectedSides, setSelectedSides] = useState(initSides);

  // Reset state when sheet opens or entry changes
  React.useEffect(() => {
    if (open) {
      setMealType(initialMealType);
      setCourseFilter('all');
      setSearch('');
      setSelectedEntrees(existingEntry?.recipe_id ? [existingEntry.recipe_id] : []);
      setSelectedSides((existingEntry?.sides || []).map(s => s.recipe_id || `__custom__${s.custom_name}`));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const dateLabel = selectedDate
    ? format(selectedDate instanceof Date ? selectedDate : parseISO(selectedDate), 'EEE, MMM d')
    : '';

  const filtered = useMemo(() => {
    return recipes.filter(r => {
      const matchesSearch = !search ||
        r.name.toLowerCase().includes(search.toLowerCase()) ||
        r.description?.toLowerCase().includes(search.toLowerCase()) ||
        r.tags?.some(t => t.includes(search.toLowerCase()));
      const matchesCourse = courseFilter === 'all' || r.meal_type === courseFilter;
      return matchesSearch && matchesCourse;
    });
  }, [recipes, search, courseFilter]);

  const toggleEntree = (id) => {
    setSelectedEntrees(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleSide = (id) => {
    setSelectedSides(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleRecipeSave = async (data) => {
    if (editingRecipe) {
      await onUpdateRecipe(editingRecipe.id, data);
    } else {
      const recipe = await onCreateRecipe(data);
      setSelectedEntrees(prev => [...prev, recipe.id]);
    }
    setEditingRecipe(null);
    setRecipeDialogOpen(false);
  };

  const handleDone = () => {
    const entreeRecipes = recipes.filter(r => selectedEntrees.includes(r.id));
    const sideRecipes = recipes.filter(r => selectedSides.includes(r.id));

    const primaryEntree = entreeRecipes[0] || null;
    const extraEntrees = entreeRecipes.slice(1);

    const sides = [
      ...extraEntrees.map(r => ({ recipe_id: r.id, custom_name: r.name })),
      ...sideRecipes.map(r => ({ recipe_id: r.id, custom_name: r.name })),
      ...(existingEntry?.sides || []).filter(s => !s.recipe_id && !selectedSides.includes(`__custom__${s.custom_name}`)),
    ];

    const payload = {
      scheduled_date: selectedDate instanceof Date ? format(selectedDate, 'yyyy-MM-dd') : selectedDate,
      meal_type: mealType,
      recipe_id: primaryEntree?.id || null,
      custom_meal_name: '',
      sides,
    };

    onSaveMeal?.(payload);
    onOpenChange(false);
  };

  const handleClear = () => {
    if (existingEntry?.id) {
      onRemoveMeal?.(existingEntry.id);
    }
    setSelectedEntrees([]);
    setSelectedSides([]);
    onOpenChange(false);
  };

  const allSelected = [
    ...recipes.filter(r => selectedEntrees.includes(r.id)),
    ...recipes.filter(r => selectedSides.includes(r.id)),
  ];
  const hasSelections = allSelected.length > 0;
  const summaryText = allSelected.map(r => r.name).join(', ');

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">

          {/* Header */}
          <div className="px-4 pt-5 pb-4 border-b shrink-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-0.5">
                  {MEAL_TYPES.find(t => t.value === mealType)?.label} · {dateLabel}
                </p>
                {hasSelections ? (
                  <p className="text-sm font-semibold text-foreground leading-snug">
                    {summaryText}
                  </p>
                ) : (
                  <p className="text-base font-semibold text-foreground">Plan this meal</p>
                )}
              </div>
              {hasSelections && (
                <Button size="sm" className="h-7 px-3 text-xs" onClick={handleDone}>
                  Done
                </Button>
              )}
            </div>
            {(hasSelections || existingEntry?.recipe_id || existingEntry?.custom_meal_name) && (
              <button
                className="text-xs text-destructive/70 hover:text-destructive mt-1 transition-colors"
                onClick={handleClear}
              >
                <Trash2 className="mr-1 inline-block h-3 w-3" />
                Delete planned meal
              </button>
            )}
          </div>

          {/* Meal type selector pills */}
          <div className="px-4 pt-3 pb-2 border-b shrink-0">
            <div className="flex gap-1.5 flex-wrap">
              {MEAL_TYPES.map(type => (
                <button
                  key={type.value}
                  onClick={() => setMealType(type.value)}
                  className={cn(
                    'px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors',
                    mealType === type.value
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  )}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          {/* Search + course filter */}
          <div className="px-4 pt-3 pb-2 space-y-2 border-b shrink-0">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search recipes..."
                  className="pl-8 h-8 text-sm"
                />
              </div>
              <Button
                size="sm"
                className="h-8 gap-1.5 shrink-0"
                onClick={() => { setEditingRecipe(null); setRecipeDialogOpen(true); }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </Button>
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {COURSE_FILTERS.map(type => (
                <button
                  key={type.value}
                  onClick={() => setCourseFilter(type.value)}
                  className={cn(
                    'px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors',
                    courseFilter === type.value
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  )}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          {/* Recipe list */}
          <div className="flex-1 overflow-y-auto px-4 py-3">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <UtensilsCrossed className="w-10 h-10 mb-3 text-muted-foreground/25" />
                <p className="font-medium text-sm text-muted-foreground mb-1">
                  {recipes.length === 0 ? 'No recipes yet' : 'No matches'}
                </p>
                {recipes.length === 0 && (
                  <>
                    <p className="text-xs text-muted-foreground/70 max-w-[200px] mb-4">
                      Save your family's favorite meals here to plan your week quickly.
                    </p>
                    <Button
                      size="sm"
                      className="gap-1.5"
                      onClick={() => { setEditingRecipe(null); setRecipeDialogOpen(true); }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Your First Recipe
                    </Button>
                  </>
                )}
              </div>
            ) : (
              <div className="border-y border-slate-200">
                {filtered.map(recipe => {
                  const isEntree = selectedEntrees.includes(recipe.id);
                  const isSide = selectedSides.includes(recipe.id);
                  return (
                    <div
                      key={recipe.id}
                      className="w-full flex items-center gap-2 px-3 py-2 border-b border-slate-100 last:border-b-0 hover:bg-slate-50 transition-colors"
                    >
                      <button
                        className="min-w-0 flex-1 flex items-center justify-between text-left"
                        onClick={() => {
                          if (isEntree) {
                            toggleEntree(recipe.id);
                          } else if (isSide) {
                            toggleSide(recipe.id);
                            toggleEntree(recipe.id);
                          } else {
                            toggleEntree(recipe.id);
                          }
                        }}
                        aria-pressed={isEntree}
                      >
                        <span className="font-medium text-sm text-slate-800 truncate">{recipe.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          {isSide && !isEntree && (
                            <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">Side</span>
                          )}
                          <div className={cn(
                            'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors',
                            isEntree ? 'bg-amber-500 border-amber-500' : 'border-muted-foreground/30'
                          )}>
                            {isEntree && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
                          </div>
                        </div>
                      </button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-slate-400 hover:text-slate-800"
                        onClick={() => { setEditingRecipe(recipe); setRecipeDialogOpen(true); }}
                        title={`Edit ${recipe.name}`}
                        aria-label={`Edit ${recipe.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom action bar */}
          {hasSelections && (
            <div className="px-4 py-3 border-t shrink-0 flex items-center justify-between gap-2 bg-background">
              <p className="text-xs text-muted-foreground truncate flex-1">
                {summaryText}
              </p>
              <Button size="sm" className="h-8 px-4 text-xs gap-1.5" onClick={handleDone}>
                <Check className="w-3.5 h-3.5" />
                Save meal
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <RecipeDialog
        open={recipeDialogOpen}
        onOpenChange={(v) => { setRecipeDialogOpen(v); if (!v) setEditingRecipe(null); }}
        recipe={editingRecipe}
        onSave={handleRecipeSave}
        onDelete={onDeleteRecipe}
      />
    </>
  );
}
