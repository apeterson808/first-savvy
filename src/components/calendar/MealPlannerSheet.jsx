import React, { useState } from 'react';
import {
  ChefHat, ChevronLeft, ChevronRight, Plus,
  Search, Clock, Edit2, Trash2, UtensilsCrossed
} from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { format, addDays, isSameDay, startOfWeek, parseISO, isSameDay as dateFnsIsSameDay } from 'date-fns';
import MealPickerPanel from './MealPickerPanel';
import RecipeDialog from './RecipeDialog';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner'];
const MEAL_TYPE_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
const MEAL_TYPE_COLORS = {
  breakfast: { dot: '#f59e0b', pill: 'bg-amber-100 text-amber-700' },
  lunch: { dot: '#0ea5e9', pill: 'bg-sky-100 text-sky-700' },
  dinner: { dot: '#475569', pill: 'bg-slate-100 text-slate-700' },
};

const RECIPE_CATEGORY_COLORS = {
  breakfast: 'bg-amber-100 text-amber-700',
  lunch: 'bg-sky-100 text-sky-700',
  dinner: 'bg-slate-100 text-slate-700',
  snack: 'bg-green-100 text-green-700',
};

const RECIPE_CATEGORIES = ['all', 'breakfast', 'lunch', 'dinner', 'snack'];

export default function MealPlannerSheet({
  open,
  onOpenChange,
  selectedDate,
  weekStart: weekStartProp,
  mealEntries = [],
  recipes = [],
  onAddEntry,
  onUpdateEntry,
  onRemoveEntry,
  onCreateRecipe,
  onUpdateRecipe,
  onDeleteRecipe,
}) {
  const [tab, setTab] = useState('week');
  const [weekStart, setWeekStart] = useState(weekStartProp ?? startOfWeek(selectedDate ?? new Date(), { weekStartsOn: 0 }));
  const [pickerState, setPickerState] = useState(null); // { date, mealType }
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeCategory, setRecipeCategory] = useState('all');
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [recipeDialogOpen, setRecipeDialogOpen] = useState(false);

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const getEntry = (date, mealType) => {
    const ds = format(date, 'yyyy-MM-dd');
    return mealEntries.find(e => {
      const ed = typeof e.scheduled_date === 'string' ? e.scheduled_date.slice(0, 10) : format(e.scheduled_date, 'yyyy-MM-dd');
      return ed === ds && e.meal_type === mealType;
    });
  };

  const handleMealSelect = async (mealData) => {
    if (!pickerState) return;
    const { date, mealType } = pickerState;
    const existing = getEntry(date, mealType);
    const payload = {
      scheduled_date: format(date, 'yyyy-MM-dd'),
      meal_type: mealType,
      recipe_id: mealData.recipe_id || null,
      custom_meal_name: mealData.custom_meal_name || '',
    };
    if (existing) {
      await onUpdateEntry(existing.id, payload);
    } else {
      await onAddEntry(payload);
    }
    setPickerState(null);
  };

  const handleRemoveEntry = async (id) => {
    await onRemoveEntry(id);
    setPickerState(null);
  };

  const handleRecipeSave = async (data) => {
    if (editingRecipe) {
      await onUpdateRecipe(editingRecipe.id, data);
    } else {
      await onCreateRecipe(data);
    }
    setEditingRecipe(null);
    setRecipeDialogOpen(false);
  };

  const filteredRecipes = recipes.filter(r => {
    const matchesSearch = !recipeSearch || r.name.toLowerCase().includes(recipeSearch.toLowerCase()) ||
      r.description?.toLowerCase().includes(recipeSearch.toLowerCase());
    const matchesCat = recipeCategory === 'all' || r.category === recipeCategory;
    return matchesSearch && matchesCat;
  });

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  return (
    <>
      <Sheet open={open} onOpenChange={(v) => { if (!v) setPickerState(null); onOpenChange(v); }}>
        <SheetContent side="right" className="w-full sm:max-w-lg p-0 flex flex-col overflow-hidden">

          {/* Header */}
          <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b shrink-0">
            <div className="flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-amber-500 shrink-0" />
              <h2 className="text-base font-semibold">Meals</h2>
            </div>
            <div className="flex rounded-lg border overflow-hidden text-xs">
              <button
                onClick={() => { setTab('week'); setPickerState(null); }}
                className={cn('px-3 py-1.5 font-medium transition-colors', tab === 'week' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50')}
              >
                This Week
              </button>
              <button
                onClick={() => { setTab('recipes'); setPickerState(null); }}
                className={cn('px-3 py-1.5 font-medium transition-colors border-l', tab === 'recipes' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50')}
              >
                Recipes
              </button>
            </div>
          </div>

          {tab === 'week' && (
            pickerState ? (
              /* Meal picker view */
              <div className="flex flex-col flex-1 min-h-0">
                <div className="flex items-center gap-2 px-4 py-3 border-b shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setPickerState(null)}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <div>
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                      {MEAL_TYPE_LABELS[pickerState.mealType]} · {format(pickerState.date, 'EEE, MMM d')}
                    </p>
                    <p className="font-semibold text-sm">Pick a Meal</p>
                  </div>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <MealPickerPanel
                    date={pickerState.date}
                    mealType={pickerState.mealType}
                    recipes={recipes}
                    existingEntry={getEntry(pickerState.date, pickerState.mealType)}
                    onSelect={handleMealSelect}
                    onCustom={handleMealSelect}
                    onRemove={handleRemoveEntry}
                    onClose={() => setPickerState(null)}
                    onAddRecipe={() => { setPickerState(null); setTab('recipes'); setRecipeDialogOpen(true); }}
                    hideHeader
                  />
                </div>
              </div>
            ) : (
              /* Week planner view */
              <div className="flex flex-col flex-1 min-h-0">
                {/* Week nav */}
                <div className="flex items-center justify-between px-4 py-2 border-b shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setWeekStart(d => addDays(d, -7))}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <div className="text-center">
                    <p className="text-xs font-medium text-slate-700">
                      {format(weekStart, 'MMM d')} — {format(addDays(weekStart, 6), 'MMM d, yyyy')}
                    </p>
                    <button
                      onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 0 }))}
                      className="text-[10px] text-sky-600 hover:text-sky-700 font-medium"
                    >
                      Jump to this week
                    </button>
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setWeekStart(d => addDays(d, 7))}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>

                {/* Day rows */}
                <div className="flex-1 overflow-y-auto">
                  {weekDays.map(day => {
                    const ds = format(day, 'yyyy-MM-dd');
                    const isToday = ds === todayStr;
                    const isSelected = selectedDate && isSameDay(day, selectedDate);

                    return (
                      <div key={ds} className={cn('border-b last:border-b-0', isToday && 'bg-amber-50/40')}>
                        <div className="flex items-center gap-2 px-4 pt-2.5 pb-1">
                          <div className={cn(
                            'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                            isToday ? 'bg-slate-900 text-white' : 'text-slate-500'
                          )}>
                            {format(day, 'd')}
                          </div>
                          <p className={cn('text-xs font-semibold uppercase tracking-wide', isToday ? 'text-slate-900' : 'text-slate-500')}>
                            {isToday ? 'Today' : format(day, 'EEEE')}
                          </p>
                        </div>

                        <div className="px-3 pb-2.5 space-y-1.5">
                          {MEAL_TYPES.map(mealType => {
                            const entry = getEntry(day, mealType);
                            const mealName = entry?.meal_recipes?.name || entry?.custom_meal_name;
                            const { dot, pill } = MEAL_TYPE_COLORS[mealType];

                            return (
                              <button
                                key={mealType}
                                onClick={() => setPickerState({ date: day, mealType })}
                                className={cn(
                                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg border transition-all text-left',
                                  mealName
                                    ? 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                                    : 'border-dashed border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                                )}
                              >
                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dot }} />
                                <span className={cn('text-[10px] font-semibold uppercase tracking-wide shrink-0 w-16', mealName ? 'text-slate-500' : 'text-slate-400')}>
                                  {MEAL_TYPE_LABELS[mealType]}
                                </span>
                                {mealName ? (
                                  <span className="text-xs font-medium text-slate-700 truncate flex-1">{mealName}</span>
                                ) : (
                                  <span className="text-xs text-slate-400 italic flex-1">Not planned</span>
                                )}
                                {mealName ? (
                                  <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                                ) : (
                                  <Plus className="w-3 h-3 text-slate-400 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          )}

          {tab === 'recipes' && (
            <div className="flex flex-col flex-1 min-h-0">
              {/* Recipe controls */}
              <div className="px-4 pt-3 pb-2 space-y-2 border-b shrink-0">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <Input
                      value={recipeSearch}
                      onChange={e => setRecipeSearch(e.target.value)}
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
                <div className="flex gap-1 flex-wrap">
                  {RECIPE_CATEGORIES.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setRecipeCategory(cat)}
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors capitalize',
                        recipeCategory === cat
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recipe list */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
                {filteredRecipes.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                    <UtensilsCrossed className="w-10 h-10 mb-3 opacity-25" />
                    <p className="font-medium text-sm mb-1">
                      {recipes.length === 0 ? 'No recipes yet' : 'No matches'}
                    </p>
                    {recipes.length === 0 && (
                      <p className="text-xs text-muted-foreground/70 max-w-[200px]">
                        Add your family's favorite meals to plan your week quickly.
                      </p>
                    )}
                    <Button
                      size="sm"
                      className="mt-4 gap-1.5"
                      onClick={() => { setEditingRecipe(null); setRecipeDialogOpen(true); }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Recipe
                    </Button>
                  </div>
                ) : (
                  filteredRecipes.map(recipe => (
                    <div
                      key={recipe.id}
                      className="group flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:shadow-sm transition-all"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className="font-semibold text-sm text-slate-800 truncate">{recipe.name}</p>
                          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => { setEditingRecipe(recipe); setRecipeDialogOpen(true); }}
                            >
                              <Edit2 className="w-3 h-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              onClick={() => onDeleteRecipe(recipe.id)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>

                        {recipe.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1 mb-1.5">{recipe.description}</p>
                        )}

                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-semibold', RECIPE_CATEGORY_COLORS[recipe.category])}>
                            {recipe.category}
                          </span>
                          {recipe.prep_time_minutes > 0 && (
                            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Clock className="w-3 h-3" />
                              {recipe.prep_time_minutes}m
                            </span>
                          )}
                          {recipe.ingredients?.length > 0 && (
                            <span className="text-[10px] text-muted-foreground">{recipe.ingredients.length} ingredients</span>
                          )}
                          {recipe.tags?.slice(0, 2).map(tag => (
                            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">{tag}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <RecipeDialog
        open={recipeDialogOpen}
        onOpenChange={(v) => { setRecipeDialogOpen(v); if (!v) setEditingRecipe(null); }}
        recipe={editingRecipe}
        onSave={handleRecipeSave}
      />
    </>
  );
}
