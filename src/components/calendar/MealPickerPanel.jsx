import React, { useState } from 'react';
import { Search, ChefHat, Plus, Clock, X, Utensils, UtensilsCrossed } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';

const MEAL_TYPE_LABELS = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

const MEAL_TYPE_BADGE = {
  entree: 'bg-slate-100 text-slate-700',
  side: 'bg-teal-100 text-teal-700',
  versatile: 'bg-muted text-muted-foreground',
};

function RecipeRow({ recipe, selected, onSelect }) {
  return (
    <button
      onClick={() => onSelect(recipe)}
      className={cn(
        'w-full text-left p-3 rounded-lg border transition-all hover:border-primary hover:bg-primary/5',
        selected ? 'border-primary bg-primary/5' : 'border-transparent bg-muted/30'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">{recipe.name}</p>
          {recipe.description && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{recipe.description}</p>
          )}
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            {recipe.meal_type && recipe.meal_type !== 'versatile' && (
              <span className={cn('text-xs px-1.5 py-0.5 rounded-full font-medium capitalize', MEAL_TYPE_BADGE[recipe.meal_type])}>
                {recipe.meal_type}
              </span>
            )}
            {recipe.prep_time_minutes > 0 && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="w-3 h-3" />
                {recipe.prep_time_minutes}m
              </span>
            )}
            {recipe.tags?.slice(0, 2).map(tag => (
              <span key={tag} className="text-xs text-muted-foreground">· {tag}</span>
            ))}
          </div>
        </div>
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
  const [search, setSearch] = useState('');
  const [sidesSearch, setSidesSearch] = useState('');
  const [customName, setCustomName] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const [customSideName, setCustomSideName] = useState('');
  const [showCustomSide, setShowCustomSide] = useState(false);

  const currentEntreeId = existingEntry?.recipe_id || null;
  const currentCustomName = existingEntry?.custom_meal_name || '';
  const currentSides = existingEntry?.sides || [];

  const filteredEntrees = recipes.filter(r => {
    if (!search) return r.meal_type !== 'side';
    return r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.description?.toLowerCase().includes(search.toLowerCase()) ||
      r.tags?.some(t => t.includes(search.toLowerCase()));
  });

  const filteredSides = recipes.filter(r => {
    const isSideOrVersatile = r.meal_type === 'side' || r.meal_type === 'versatile';
    if (!sidesSearch) return isSideOrVersatile;
    return r.name.toLowerCase().includes(sidesSearch.toLowerCase()) ||
      r.description?.toLowerCase().includes(sidesSearch.toLowerCase()) ||
      r.tags?.some(t => t.includes(sidesSearch.toLowerCase()));
  });

  const dateLabel = date instanceof Date ? format(date, 'EEE, MMM d') : format(parseISO(date), 'EEE, MMM d');

  const handleSelectEntree = (recipe) => {
    onSelect({
      recipe_id: recipe.id,
      custom_meal_name: '',
      recipe,
      sides: currentSides,
    });
  };

  const handleCustomEntreeSubmit = () => {
    if (!customName.trim()) return;
    onCustom({
      recipe_id: null,
      custom_meal_name: customName.trim(),
      sides: currentSides,
    });
    setCustomName('');
    setShowCustom(false);
  };

  const handleAddSide = (recipe) => {
    if (currentSides.some(s => s.recipe_id === recipe.id)) return;
    const newSides = [...currentSides, { recipe_id: recipe.id, custom_name: recipe.name }];
    onSelect({
      recipe_id: currentEntreeId,
      custom_meal_name: currentCustomName,
      sides: newSides,
    });
  };

  const handleAddCustomSide = () => {
    if (!customSideName.trim()) return;
    const newSides = [...currentSides, { recipe_id: null, custom_name: customSideName.trim() }];
    onSelect({
      recipe_id: currentEntreeId,
      custom_meal_name: currentCustomName,
      sides: newSides,
    });
    setCustomSideName('');
    setShowCustomSide(false);
  };

  const handleRemoveSide = (index) => {
    const newSides = currentSides.filter((_, i) => i !== index);
    onSelect({
      recipe_id: currentEntreeId,
      custom_meal_name: currentCustomName,
      sides: newSides,
    });
  };

  const hasEntree = currentEntreeId || currentCustomName;

  return (
    <div className="flex flex-col h-full">
      {!hideHeader && (
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b shrink-0">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
              {MEAL_TYPE_LABELS[mealType]} · {dateLabel}
            </p>
            <h3 className="font-semibold text-base">Plan this meal</h3>
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      <ScrollArea className="flex-1">
        <div className="px-4 pt-4 pb-6 space-y-5">

          {/* ── Entree section ── */}
          <section>
            <div className="flex items-center gap-2 mb-2">
              <Utensils className="w-4 h-4 text-amber-500 shrink-0" />
              <h4 className="text-sm font-semibold">Main / Entree</h4>
              {hasEntree && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs text-destructive hover:text-destructive ml-auto px-2"
                  onClick={() => onRemove && onRemove(existingEntry?.id)}
                >
                  Clear meal
                </Button>
              )}
            </div>

            {hasEntree && (
              <div className="mb-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-amber-600 shrink-0" />
                <p className="text-sm font-medium text-amber-900 truncate flex-1">
                  {existingEntry?.meal_recipes?.name || currentCustomName}
                </p>
                <span className="text-xs text-amber-600">Planned</span>
              </div>
            )}

            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search entrees..."
                className="pl-9 h-9"
                autoFocus={!hasEntree}
              />
            </div>

            {filteredEntrees.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                {search ? 'No matches' : 'No recipes yet'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {filteredEntrees.map(recipe => (
                  <RecipeRow
                    key={recipe.id}
                    recipe={recipe}
                    selected={currentEntreeId === recipe.id}
                    onSelect={handleSelectEntree}
                  />
                ))}
              </div>
            )}

            <div className="mt-2 space-y-1.5">
              {showCustom ? (
                <div className="flex gap-2">
                  <Input
                    value={customName}
                    onChange={e => setCustomName(e.target.value)}
                    placeholder="Type a meal name..."
                    className="flex-1 h-9 text-sm"
                    autoFocus
                    onKeyDown={e => e.key === 'Enter' && handleCustomEntreeSubmit()}
                  />
                  <Button size="sm" onClick={handleCustomEntreeSubmit} disabled={!customName.trim()}>
                    Set
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setShowCustom(false); setCustomName(''); }}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 border-dashed text-sm h-9"
                    onClick={() => setShowCustom(true)}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1.5" />
                    Custom name
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 border-dashed text-sm h-9"
                    onClick={onAddRecipe}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1.5" />
                    New recipe
                  </Button>
                </div>
              )}
            </div>
          </section>

          {/* ── Sides section ── */}
          <section>
            <div className="flex items-center gap-2 mb-2">
              <UtensilsCrossed className="w-4 h-4 text-teal-500 shrink-0" />
              <h4 className="text-sm font-semibold">Sides</h4>
              <span className="text-xs text-muted-foreground ml-1">
                {currentSides.length > 0 ? `${currentSides.length} added` : 'optional'}
              </span>
            </div>

            {currentSides.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {currentSides.map((side, i) => (
                  <Badge
                    key={i}
                    variant="secondary"
                    className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground text-xs gap-1"
                    onClick={() => handleRemoveSide(i)}
                  >
                    {side.custom_name}
                    <X className="w-3 h-3" />
                  </Badge>
                ))}
              </div>
            )}

            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={sidesSearch}
                onChange={e => setSidesSearch(e.target.value)}
                placeholder="Search sides..."
                className="pl-9 h-9"
              />
            </div>

            {filteredSides.length > 0 && (
              <div className="space-y-1.5">
                {filteredSides.map(recipe => {
                  const isAdded = currentSides.some(s => s.recipe_id === recipe.id);
                  return (
                    <button
                      key={recipe.id}
                      onClick={() => !isAdded && handleAddSide(recipe)}
                      disabled={isAdded}
                      className={cn(
                        'w-full text-left p-2.5 rounded-lg border transition-all text-sm',
                        isAdded
                          ? 'border-teal-200 bg-teal-50 opacity-60 cursor-default'
                          : 'border-transparent bg-muted/30 hover:border-teal-300 hover:bg-teal-50/50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{recipe.name}</p>
                          {recipe.prep_time_minutes > 0 && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                              <Clock className="w-3 h-3" />
                              {recipe.prep_time_minutes}m
                            </span>
                          )}
                        </div>
                        {isAdded ? (
                          <span className="text-xs text-teal-600 font-medium shrink-0">Added</span>
                        ) : (
                          <Plus className="w-4 h-4 text-muted-foreground shrink-0" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-2">
              {showCustomSide ? (
                <div className="flex gap-2">
                  <Input
                    value={customSideName}
                    onChange={e => setCustomSideName(e.target.value)}
                    placeholder="e.g. Rice, Salad, Corn..."
                    className="flex-1 h-9 text-sm"
                    autoFocus
                    onKeyDown={e => e.key === 'Enter' && handleAddCustomSide()}
                  />
                  <Button size="sm" onClick={handleAddCustomSide} disabled={!customSideName.trim()}>
                    Add
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setShowCustomSide(false); setCustomSideName(''); }}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full border-dashed text-sm h-9"
                  onClick={() => setShowCustomSide(true)}
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5" />
                  Add a side
                </Button>
              )}
            </div>
          </section>

        </div>
      </ScrollArea>
    </div>
  );
}
