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
          <div className="flex items-center justify-between px-4 pt-5 pb-4 border-b shrink-0">
            <div className="flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-amber-500" />
              <div>
                <h2 className="text-base font-semibold leading-tight">Meal Manager</h2>
                <p className="text-xs text-muted-foreground">{recipes.length} saved {recipes.length === 1 ? 'recipe' : 'recipes'}</p>
              </div>
            </div>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => { setEditingRecipe(null); setRecipeDialogOpen(true); }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Recipe
            </Button>
          </div>

          {/* Search + filter */}
          <div className="px-4 pt-3 pb-2 space-y-2 border-b shrink-0">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search recipes..."
                className="pl-8 h-8 text-sm"
              />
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
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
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
                  className="group flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-white hover:shadow-sm transition-all"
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
                      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{recipe.description}</p>
                    )}

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-semibold', CATEGORY_COLORS[recipe.category])}>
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
                      {recipe.tags?.slice(0, 3).map(tag => (
                        <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">{tag}</span>
                      ))}
                      {recipe.tags?.length > 3 && (
                        <span className="text-[10px] text-slate-400">+{recipe.tags.length - 3}</span>
                      )}
                    </div>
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
