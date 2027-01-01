import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, addDays, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, UtensilsCrossed, ChefHat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useProfile } from '@/contexts/ProfileContext';
import { mealPlanEntriesAPI } from '@/api/mealPlanEntries';
import { mealRecipesAPI } from '@/api/mealRecipes';
import MealPlannerSheet from '@/components/calendar/MealPlannerSheet';
import { toast } from 'sonner';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const MEAL_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

export default function MealsPage() {
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id;
  const queryClient = useQueryClient();
  const [weekStart, setWeekStart] = useState(() =>
    startOfWeek(new Date(), { weekStartsOn: 0 })
  );
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [plannerDate, setPlannerDate] = useState(null);
  const [plannerMealType, setPlannerMealType] = useState('dinner');
  const [plannerEntry, setPlannerEntry] = useState(null);

  const weekStartStr = format(weekStart, 'yyyy-MM-dd');
  const weekEndStr = format(addDays(weekStart, 6), 'yyyy-MM-dd');

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['meals-page-entries', profileId, weekStartStr],
    queryFn: () => mealPlanEntriesAPI.getEntriesForRange(profileId, weekStartStr, weekEndStr),
    enabled: !!profileId,
  });

  const { data: recipes = [] } = useQuery({
    queryKey: ['mealRecipes', profileId],
    queryFn: () => mealRecipesAPI.getRecipes(profileId),
    enabled: !!profileId,
  });

  const entryFor = (date, mealType) =>
    (entries || []).find(e => e.scheduled_date === date && e.meal_type === mealType);

  const mealTitle = (entry) => {
    if (!entry) return '';
    const entree = entry.meal_recipes?.name || entry.custom_meal_name || '';
    const sides = (entry.sides || []).map(s => s.custom_name).filter(Boolean);
    return [entree, ...sides].join(', ');
  };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['meals-page-entries', profileId] });
    queryClient.invalidateQueries({ queryKey: ['mealPlanEntries', profileId] });
    queryClient.invalidateQueries({ queryKey: ['command-meals', profileId] });
  };

  const openPlanner = (date, mealType) => {
    const existing = entryFor(date, mealType) || null;
    setPlannerDate(date);
    setPlannerMealType(mealType);
    setPlannerEntry(existing);
    setPlannerOpen(true);
  };

  const handleSaveMeal = async (payload) => {
    try {
      const existing = entryFor(payload.scheduled_date, payload.meal_type);
      if (existing) {
        await mealPlanEntriesAPI.updateEntry(existing.id, payload);
      } else {
        await mealPlanEntriesAPI.createEntry(profileId, payload);
      }
      invalidate();
      toast.success('Meal saved');
    } catch (err) {
      toast.error(err.message || 'Could not save meal');
    }
  };

  const handleRemoveMeal = async (entryId) => {
    try {
      await mealPlanEntriesAPI.deleteEntry(entryId);
      invalidate();
      toast.success('Meal removed');
    } catch (err) {
      toast.error(err.message || 'Could not remove meal');
    }
  };

  if (!profileId) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold text-slate-900 leading-tight">Meals</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Plan the week. Tap any meal to change it — recipes live in the planner.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => setWeekStart(d => addDays(d, -7))} aria-label="Previous week">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button size="sm" variant="outline" className="h-9" onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 0 }))}>
            Today
          </Button>
          <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => setWeekStart(d => addDays(d, 7))} aria-label="Next week">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="text-sm font-semibold text-slate-600">
        {format(weekStart, 'MMMM d')} – {format(addDays(weekStart, 6), 'MMMM d, yyyy')}
      </div>

      {isLoading ? (
        <div className="bg-white rounded-2xl py-16 text-center text-slate-400 text-sm">Loading meals...</div>
      ) : (
        <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
          <table className="w-full border-collapse min-w-[760px]">
            <thead>
              <tr>
                <th className="w-24 p-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-400 border-b border-slate-100" />
                {days.map(day => {
                  const isToday = format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
                  return (
                    <th key={format(day, 'yyyy-MM-dd')} className="p-2.5 text-left border-b border-slate-100">
                      <span className={cn('text-[13px]', isToday ? 'text-[#2b8179] font-bold' : 'text-slate-900 font-semibold')}>
                        {isToday ? 'Today' : format(day, 'EEE')}
                      </span>{' '}
                      <span className="text-slate-400 text-[13px] font-normal">{format(day, 'd')}</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {MEAL_TYPES.map(mealType => (
                <tr key={mealType}>
                  <td className="p-2.5 border-b border-slate-100">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      {MEAL_LABELS[mealType]}
                    </span>
                  </td>
                  {days.map(day => {
                    const dateStr = format(day, 'yyyy-MM-dd');
                    const entry = entryFor(dateStr, mealType);
                    const title = mealTitle(entry);
                    return (
                      <td key={dateStr + mealType} className="border-b border-l border-slate-100 align-top p-1">
                        <button
                          onClick={() => openPlanner(dateStr, mealType)}
                          className={cn(
                            'w-full min-h-[52px] rounded-lg px-2 py-1.5 text-left transition-colors flex items-center gap-1.5',
                            title ? 'hover:bg-amber-50' : 'hover:bg-slate-50'
                          )}
                        >
                          {title ? (
                            <span className="text-[13px] text-slate-900 font-medium leading-snug line-clamp-2">{title}</span>
                          ) : (
                            <span className="text-slate-300 flex items-center gap-1 text-[13px]">
                              <Plus className="w-3.5 h-3.5" />
                              Add
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {recipes.length === 0 && !isLoading && (
        <div className="bg-white border border-slate-200 border-dashed rounded-2xl p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#eaf5f2] flex items-center justify-center flex-none">
            <ChefHat className="w-5 h-5 text-[#2b8179]" />
          </div>
          <p className="text-sm text-slate-500">
            No recipes saved yet — tap any meal above and use <b>Add</b> in the planner to save your family's first recipe.
            Recipes with ingredients can be sent to the Grocery list on the Lists page.
          </p>
        </div>
      )}

      <MealPlannerSheet
        open={plannerOpen}
        onOpenChange={setPlannerOpen}
        recipes={recipes}
        selectedDate={plannerDate}
        initialMealType={plannerMealType}
        existingEntry={plannerEntry}
        onSaveMeal={handleSaveMeal}
        onRemoveMeal={handleRemoveMeal}
        onCreateRecipe={(data) => mealRecipesAPI.createRecipe(profileId, data)}
        onUpdateRecipe={(id, data) => mealRecipesAPI.updateRecipe(id, data)}
        onDeleteRecipe={(id) => mealRecipesAPI.deleteRecipe(id)}
      />
    </div>
  );
}
