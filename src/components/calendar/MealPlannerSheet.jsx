import React, { useState } from 'react';
import { ChefHat, ChevronLeft } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { format, parseISO, isSameDay } from 'date-fns';
import MealPickerPanel from './MealPickerPanel';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner'];
const MEAL_TYPE_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };

const MEAL_SLOT_COLORS = {
  breakfast: { dot: '#f59e0b', bg: 'bg-amber-50', border: 'border-amber-200 hover:border-amber-400' },
  lunch: { dot: '#0ea5e9', bg: 'bg-sky-50', border: 'border-sky-200 hover:border-sky-400' },
  dinner: { dot: '#64748b', bg: 'bg-slate-50', border: 'border-slate-200 hover:border-slate-400' },
};

export default function MealPlannerSheet({
  open,
  onOpenChange,
  selectedDate,
  mealEntries = [],
  recipes = [],
  onAddEntry,
  onUpdateEntry,
  onRemoveEntry,
}) {
  const [pickerMealType, setPickerMealType] = useState(null);

  const dateStr = selectedDate ? format(selectedDate, 'yyyy-MM-dd') : null;

  const getEntry = (mealType) => {
    return mealEntries.find(e => {
      const d = typeof e.scheduled_date === 'string' ? e.scheduled_date.slice(0, 10) : format(e.scheduled_date, 'yyyy-MM-dd');
      return d === dateStr && e.meal_type === mealType;
    });
  };

  const handleMealSelect = async (mealType, mealData) => {
    const existing = getEntry(mealType);
    const payload = {
      scheduled_date: dateStr,
      meal_type: mealType,
      recipe_id: mealData.recipe_id || null,
      custom_meal_name: mealData.custom_meal_name || '',
    };
    if (existing) {
      await onUpdateEntry(existing.id, payload);
    } else {
      await onAddEntry(payload);
    }
    setPickerMealType(null);
  };

  const handleClose = () => {
    setPickerMealType(null);
    onOpenChange(false);
  };

  if (!selectedDate) return null;

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
        {pickerMealType ? (
          <div className="flex flex-col h-full">
            <div className="flex items-center gap-2 px-4 pt-4 pb-3 border-b shrink-0">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => setPickerMealType(null)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                  {MEAL_TYPE_LABELS[pickerMealType]} · {format(selectedDate, 'EEE, MMM d')}
                </p>
                <h3 className="font-semibold text-base">Pick a Meal</h3>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <MealPickerPanel
                date={selectedDate}
                mealType={pickerMealType}
                recipes={recipes}
                existingEntry={getEntry(pickerMealType)}
                onSelect={(data) => handleMealSelect(pickerMealType, data)}
                onCustom={(data) => handleMealSelect(pickerMealType, data)}
                onRemove={async (id) => { await onRemoveEntry(id); setPickerMealType(null); }}
                onClose={() => setPickerMealType(null)}
                onAddRecipe={() => {}}
                hideHeader
              />
            </div>
          </div>
        ) : (
          <>
            <SheetHeader className="px-4 pt-5 pb-3 border-b shrink-0">
              <div className="flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-amber-500" />
                <SheetTitle>Meals</SheetTitle>
              </div>
              <p className="text-sm text-muted-foreground">{format(selectedDate, 'EEEE, MMMM d')}</p>
            </SheetHeader>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {MEAL_TYPES.map(mealType => {
                const entry = getEntry(mealType);
                const mealName = entry?.meal_recipes?.name || entry?.custom_meal_name;
                const { dot, bg, border } = MEAL_SLOT_COLORS[mealType];

                return (
                  <button
                    key={mealType}
                    onClick={() => setPickerMealType(mealType)}
                    className={cn(
                      'w-full flex items-center gap-3 p-4 rounded-xl border-2 border-dashed transition-all text-left',
                      entry ? `border-solid ${bg} ${border}` : `${border} hover:${bg}`
                    )}
                  >
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0 mt-0.5"
                      style={{ backgroundColor: dot }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">
                        {MEAL_TYPE_LABELS[mealType]}
                      </p>
                      {mealName ? (
                        <p className="text-sm font-medium text-foreground truncate">{mealName}</p>
                      ) : (
                        <p className="text-sm text-muted-foreground/60 italic">Not planned — tap to add</p>
                      )}
                    </div>
                    {entry && (
                      <span className="text-xs text-muted-foreground shrink-0">Change</span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
