import { useMemo, useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { format, addDays } from 'date-fns';
import {
  Plus, ShoppingCart, Luggage, ListChecks, Trash2, Check, Plane,
  ChefHat, X, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useProfile } from '@/contexts/ProfileContext';
import { householdListsAPI } from '@/api/householdLists';
import { mealPlanEntriesAPI } from '@/api/mealPlanEntries';
import { tripsAPI } from '@/api/trips';
import { toast } from 'sonner';

function ListPanel({ list, items, isLoading, onAdd, onToggle, onDelete, onRemoveList, extraAction, emptyHint }) {
  const [text, setText] = useState('');
  const [qty, setQty] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAdd(text.trim(), qty.trim() || null);
    setText('');
    setQty('');
  };

  const unchecked = items.filter(i => !i.is_checked);
  const checked = items.filter(i => i.is_checked);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="font-semibold text-slate-900 truncate">{list?.name}</h3>
        <div className="flex items-center gap-1.5 flex-none">
          {extraAction}
          {onRemoveList && (
            <Button
              size="icon" variant="ghost"
              className="h-8 w-8 text-slate-400 hover:text-red-500"
              onClick={onRemoveList}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      <form onSubmit={submit} className="flex gap-2 mb-3">
        <Input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Add an item..."
          className="h-9 text-sm"
        />
        <Input
          value={qty}
          onChange={e => setQty(e.target.value)}
          placeholder="Qty"
          className="h-9 text-sm w-16 flex-none"
        />
        <Button type="submit" size="icon" className="h-9 w-9 flex-none bg-[#2b8179] hover:bg-[#236e67]">
          <Plus className="w-4 h-4" />
        </Button>
      </form>

      {isLoading ? (
        <div className="py-8 flex justify-center text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-400 py-6 text-center">{emptyHint}</p>
      ) : (
        <div className="space-y-0.5 max-h-80 overflow-y-auto">
          {unchecked.map(item => (
            <ItemRow key={item.id} item={item} onToggle={onToggle} onDelete={onDelete} />
          ))}
          {checked.length > 0 && (
            <>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 pt-3 pb-1 px-1">
                Checked off
              </div>
              {checked.map(item => (
                <ItemRow key={item.id} item={item} onToggle={onToggle} onDelete={onDelete} />
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ItemRow({ item, onToggle, onDelete }) {
  return (
    <div
      className={cn(
        'group flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-50 transition-colors',
        item.is_checked && 'opacity-60'
      )}
    >
      <button
        onClick={() => onToggle(item)}
        aria-label={item.is_checked ? 'Uncheck item' : 'Check item'}
        className={cn(
          'flex-none w-[20px] h-[20px] rounded-md border-2 flex items-center justify-center transition-colors',
          item.is_checked ? 'bg-[#2b8179] border-[#2b8179] text-white' : 'border-slate-300 bg-white'
        )}
      >
        {item.is_checked && <Check className="w-3 h-3" strokeWidth={3} />}
      </button>
      <span className={cn('flex-1 text-sm text-slate-900 min-w-0 truncate', item.is_checked && 'line-through text-slate-400')}>
        {item.title}
        {item.quantity && <span className="text-slate-400 ml-1.5">{item.quantity}</span>}
        {item.source === 'meal_plan' && (
          <ChefHat className="w-3.5 h-3.5 inline ml-1.5 text-slate-300" title="From meal plan" />
        )}
      </span>
      <button
        onClick={() => onDelete(item)}
        className="flex-none text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label="Remove item"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export default function ListsPage() {
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id;
  const queryClient = useQueryClient();
  const [newListName, setNewListName] = useState('');
  const [filling, setFilling] = useState(false);

  const { data: lists = [], isLoading: listsLoading } = useQuery({
    queryKey: ['household-lists', profileId],
    queryFn: () => householdListsAPI.getLists(profileId),
    enabled: !!profileId,
  });

  const groceryList = lists.find(l => l.list_type === 'grocery') || null;
  const packingLists = lists.filter(l => l.list_type === 'packing');
  const customLists = lists.filter(l => l.list_type === 'custom');

  const { data: groceryItems = [], isLoading: groceryLoading } = useQuery({
    queryKey: ['household-list-items', groceryList?.id],
    queryFn: () => householdListsAPI.getItems(groceryList.id),
    enabled: !!groceryList?.id,
  });

  const { data: packingListsItems = {} } = useQuery({
    queryKey: ['household-packing-items', packingLists.map(l => l.id).join(',')],
    queryFn: async () => {
      const entries = await Promise.all(
        packingLists.map(async l => [l.id, await householdListsAPI.getItems(l.id)])
      );
      return Object.fromEntries(entries);
    },
    enabled: packingLists.length > 0,
  });

  const { data: customListsItems = {} } = useQuery({
    queryKey: ['household-custom-items', customLists.map(l => l.id).join(',')],
    queryFn: async () => {
      const entries = await Promise.all(
        customLists.map(async l => [l.id, await householdListsAPI.getItems(l.id)])
      );
      return Object.fromEntries(entries);
    },
    enabled: customLists.length > 0,
  });

  // Upcoming trips that don't have a packing list yet
  const { data: trips = [] } = useQuery({
    queryKey: ['household-lists-trips', profileId],
    queryFn: () => tripsAPI.getTrips(profileId),
    enabled: !!profileId,
  });
  const upcomingTrips = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    return (trips || [])
      .filter(t => t.status !== 'completed' && t.end_date >= today)
      .filter(t => !packingLists.some(l => l.trip_id === t.id))
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
  }, [trips, packingLists]);

  const invalidateLists = () => {
    queryClient.invalidateQueries({ queryKey: ['household-lists', profileId] });
  };
  const invalidateItems = (listId) => {
    queryClient.invalidateQueries({ queryKey: ['household-list-items', listId] });
    queryClient.invalidateQueries({ queryKey: ['household-packing-items'] });
    queryClient.invalidateQueries({ queryKey: ['household-custom-items'] });
  };

  const ensureGrocery = useMutation({
    mutationFn: () => householdListsAPI.getOrCreateGroceryList(profileId),
    onSuccess: () => invalidateLists(),
  });

  const addMutation = useMutation({
    mutationFn: ({ listId, title, quantity }) =>
      householdListsAPI.addItem(listId, { title, quantity }),
    onSuccess: (_data, vars) => invalidateItems(vars.listId),
  });

  const toggleMutation = useMutation({
    mutationFn: item => householdListsAPI.toggleItem(item.id, !item.is_checked),
    onSuccess: (_d, item) => invalidateItems(item.list_id),
  });

  const deleteMutation = useMutation({
    mutationFn: item => householdListsAPI.deleteItem(item.id),
    onSuccess: (_d, item) => invalidateItems(item.list_id),
  });

  const createListMutation = useMutation({
    mutationFn: name => householdListsAPI.createList(profileId, { name, listType: 'custom' }),
    onSuccess: () => { setNewListName(''); invalidateLists(); },
    onError: err => toast.error(err.message || 'Could not create list'),
  });

  const addPackingList = useMutation({
    mutationFn: trip => householdListsAPI.createList(profileId, {
      name: `Packing: ${trip.name || trip.destination || 'Trip'}`,
      listType: 'packing',
      tripId: trip.id,
    }),
    onSuccess: () => invalidateLists(),
  });

  const removeList = useMutation({
    mutationFn: list => householdListsAPI.deleteList(list.id),
    onSuccess: () => invalidateLists(),
  });

  const clearChecked = useMutation({
    mutationFn: listId => householdListsAPI.deleteCheckedItems(listId),
    onSuccess: (_d, listId) => invalidateItems(listId),
  });

  // Fill the grocery list from this week's planned meals.
  const fillFromMealPlan = async () => {
    if (!groceryList) return;
    setFilling(true);
    try {
      let list = groceryList;
      const weekStart = format(new Date(), 'yyyy-MM-dd');
      const weekEnd = format(addDays(new Date(), 6), 'yyyy-MM-dd');
      const entries = await mealPlanEntriesAPI.getEntriesForRange(profileId, weekStart, weekEnd);

      // Recipe ingredients are [{name, quantity, unit}]
      const wanted = new Map(); // key: lower name -> {title, quantity}
      (entries || []).forEach(entry => {
        const ingredients = entry.meal_recipes?.ingredients;
        if (!Array.isArray(ingredients)) return;
        ingredients.forEach(ing => {
          const name = (ing?.name || '').trim();
          if (!name) return;
          const key = name.toLowerCase();
          if (!wanted.has(key)) {
            const qtyBits = [ing.quantity, ing.unit].filter(b => b !== undefined && b !== null && String(b).trim() !== '');
            wanted.set(key, { title: name, quantity: qtyBits.join(' ') || null });
          }
        });
      });

      const existingItems = await householdListsAPI.getItems(list.id);
      const existingKeys = new Set(existingItems.map(i => i.title.toLowerCase()));

      const missing = [...wanted.values()].filter(w => !existingKeys.has(w.title.toLowerCase()));
      for (const w of missing) {
        await householdListsAPI.addItem(list.id, { title: w.title, quantity: w.quantity, source: 'meal_plan' });
      }
      invalidateItems(list.id);
      if (missing.length === 0) {
        toast.success('Grocery list is already up to date with this week\'s meals');
      } else {
        toast.success(`Added ${missing.length} item${missing.length !== 1 ? 's' : ''} from this week's meals`);
      }
    } catch (err) {
      toast.error(err.message || 'Could not fill from meal plan');
    } finally {
      setFilling(false);
    }
  };

  if (!profileId) return null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[28px] font-bold text-slate-900 leading-tight">Lists</h1>
        <p className="text-slate-500 text-sm mt-0.5">Grocery, trip packing and any other family lists.</p>
      </div>

      {/* Grocery */}
      {groceryList ? (
        <ListPanel
          list={groceryList}
          items={groceryItems}
          isLoading={groceryLoading}
          onAdd={(title, quantity) => addMutation.mutate({ listId: groceryList.id, title, quantity })}
          onToggle={item => toggleMutation.mutate(item)}
          onDelete={item => deleteMutation.mutate(item)}
          extraAction={
            <Button
              size="sm" variant="outline"
              className="text-[#2b8179] border-[#2b8179] font-medium"
              disabled={filling}
              onClick={fillFromMealPlan}
            >
              {filling ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <ChefHat className="w-3.5 h-3.5 mr-1.5" />}
              Fill from this week's meals
            </Button>
          }
          emptyHint="Nothing on the grocery list yet. Add items by hand, or fill it from this week's meals."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#eaf5f2] flex items-center justify-center flex-none">
              <ShoppingCart className="w-5 h-5 text-[#2b8179]" />
            </div>
            <div>
              <p className="font-semibold text-slate-900 text-sm">Grocery list</p>
              <p className="text-xs text-slate-500">One shared list for the whole family.</p>
            </div>
          </div>
          <Button
            size="sm"
            className="bg-[#2b8179] hover:bg-[#236e67] text-white"
            disabled={ensureGrocery.isPending}
            onClick={() => ensureGrocery.mutate()}
          >
            {ensureGrocery.isPending ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Plus className="w-4 h-4 mr-1.5" />}
            Create grocery list
          </Button>
        </div>
      )}

      {/* Packing lists */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Luggage className="w-4 h-4 text-slate-500" />
          <h2 className="font-semibold text-slate-900">Trip packing</h2>
        </div>
        {packingLists.length === 0 && upcomingTrips.length === 0 && (
          <p className="text-sm text-slate-400">No trips coming up. When you add a trip on the Calendar, its packing list will appear here.</p>
        )}
        {packingLists.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {packingLists.map(list => (
              <ListPanel
                key={list.id}
                list={list}
                items={packingListsItems[list.id] || []}
                isLoading={false}
                onAdd={(title, quantity) => addMutation.mutate({ listId: list.id, title, quantity })}
                onToggle={item => toggleMutation.mutate(item)}
                onDelete={item => deleteMutation.mutate(item)}
                onRemoveList={() => removeList.mutate(list)}
                emptyHint="Nothing to pack yet."
              />
            ))}
          </div>
        )}
        {upcomingTrips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {upcomingTrips.slice(0, 4).map(trip => (
              <Button
                key={trip.id}
                size="sm"
                variant="outline"
                className="text-slate-600"
                onClick={() => addPackingList.mutate(trip)}
              >
                <Plane className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
                Add packing list for {trip.name || trip.destination || 'trip'}
              </Button>
            ))}
          </div>
        )}
      </section>

      {/* Custom lists */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <ListChecks className="w-4 h-4 text-slate-500" />
          <h2 className="font-semibold text-slate-900">Your lists</h2>
        </div>
        <form
          className="flex gap-2 max-w-sm"
          onSubmit={(e) => { e.preventDefault(); if (newListName.trim()) createListMutation.mutate(newListName.trim()); }}
        >
          <Input
            value={newListName}
            onChange={e => setNewListName(e.target.value)}
            placeholder="New list name..."
            className="h-9 text-sm"
          />
          <Button type="submit" size="sm" className="bg-[#2b8179] hover:bg-[#236e67] text-white flex-none" disabled={!newListName.trim() || createListMutation.isPending}>
            <Plus className="w-4 h-4 mr-1" />
            Add
          </Button>
        </form>
        {customLists.length === 0 ? (
          <p className="text-sm text-slate-400">No custom lists yet — name one above, like "Hardware store" or "Birthday ideas".</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {customLists.map(list => (
              <ListPanel
                key={list.id}
                list={list}
                items={customListsItems[list.id] || []}
                isLoading={false}
                onAdd={(title, quantity) => addMutation.mutate({ listId: list.id, title, quantity })}
                onToggle={item => toggleMutation.mutate(item)}
                onDelete={item => deleteMutation.mutate(item)}
                onRemoveList={() => removeList.mutate(list)}
                emptyHint="Nothing on this list yet."
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
