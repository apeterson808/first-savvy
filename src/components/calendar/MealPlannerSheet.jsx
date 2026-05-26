import React, { useState } from 'react';
import { ChefHat, Plus, Search, Clock, Edit2, Trash2, UtensilsCrossed } from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import RecipeDialog from './RecipeDialog';

const CATEGORIES = ['all', 'breakfast', 'lunch', 'dinner', 'snack'];
const CATEGORY_COLORS = {
  breakfast: 'bg-amber-100 text-amber-700',
  lunch: 'bg-sky-100 text-sky-700',
  dinner: 'bg-slate-100 text-slate-700',
  snack: 'bg-green-100 text-green-700',
};

export default function MealPlannerSheet({
  open,
  onOpenChange,
  recipes = [],
  onCreateRecipe,
  onUpdateRecipe,
  onDeleteRecipe,
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [recipeDialogOpen, setRecipeDialogOpen] = useState(false);

  const filtered = recipes.filter(r => {
    const matchesSearch = !search ||
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.description?.toLowerCase().includes(search.toLowerCase()) ||
      r.tags?.some(t => t.includes(search.toLowerCase()));
    const matchesCat = category === 'all' || r.category === category;
    return matchesSearch && matchesCat;
  });

  const handleSave = async (data) => {
    if (editingRecipe) {
      await onUpdateRecipe(editingRecipe.id, data);
    } else {
      await onCreateRecipe(data);
    }
    setEditingRecipe(null);
    setRecipeDialogOpen(false);
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">

          {/* Header */}
          <div className="flex items-center gap-2 px-4 pt-5 pb-4 border-b shrink-0">
            <ChefHat className="w-5 h-5 text-amber-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold leading-tight">Meal Manager</h2>
              <p className="text-xs text-muted-foreground">{recipes.length} saved {recipes.length === 1 ? 'recipe' : 'recipes'}</p>
            </div>
          </div>

          {/* Search + filter */}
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
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={cn(
                    'px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors capitalize',
                    category === cat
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
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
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
              filtered.map(recipe => (
                <div
                  key={recipe.id}
                  className="group flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-sm text-slate-800 truncate">{recipe.name}</p>
                      <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-semibold shrink-0', CATEGORY_COLORS[recipe.category])}>
                        {recipe.category}
                      </span>
                      {recipe.prep_time_minutes > 0 && (
                        <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground shrink-0">
                          <Clock className="w-2.5 h-2.5" />
                          {recipe.prep_time_minutes}m
                        </span>
                      )}
                      {recipe.description && (
                        <span className="text-[10px] text-muted-foreground truncate hidden sm:inline">{recipe.description}</span>
                      )}
                    </div>
                  </div>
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
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>

      <RecipeDialog
        open={recipeDialogOpen}
        onOpenChange={(v) => { setRecipeDialogOpen(v); if (!v) setEditingRecipe(null); }}
        recipe={editingRecipe}
        onSave={handleSave}
      />
    </>
  );
}
