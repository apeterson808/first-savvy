import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Clock, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';

const MEAL_TYPES = [
  { value: 'versatile', label: 'Versatile (works as anything)' },
  { value: 'entree', label: 'Entree / Main dish' },
  { value: 'side', label: 'Side dish' },
];

const SUGGESTED_TAGS = [
  'breakfast', 'lunch', 'dinner', 'snack',
  'quick', 'vegetarian', 'kids love it', 'healthy', 'easy', 'slow cooker', 'freezer meal',
];

export default function RecipeDialog({ open, onOpenChange, recipe, onSave, onDelete }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [mealType, setMealType] = useState('versatile');
  const [prepTime, setPrepTime] = useState('');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [ingredients, setIngredients] = useState([{ name: '', quantity: '', unit: '' }]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (recipe) {
      setName(recipe.name || '');
      setDescription(recipe.description || '');
      setMealType(recipe.meal_type || 'versatile');
      setPrepTime(recipe.prep_time_minutes ? String(recipe.prep_time_minutes) : '');
      setTags(recipe.tags || []);
      setIngredients(
        recipe.ingredients?.length > 0
          ? recipe.ingredients
          : [{ name: '', quantity: '', unit: '' }]
      );
    } else {
      setName('');
      setDescription('');
      setMealType('versatile');
      setPrepTime('');
      setTags([]);
      setTagInput('');
      setIngredients([{ name: '', quantity: '', unit: '' }]);
    }
  }, [recipe, open]);

  const addIngredient = () => {
    setIngredients(prev => [...prev, { name: '', quantity: '', unit: '' }]);
  };

  const removeIngredient = (index) => {
    setIngredients(prev => prev.filter((_, i) => i !== index));
  };

  const updateIngredient = (index, field, value) => {
    setIngredients(prev => prev.map((ing, i) => i === index ? { ...ing, [field]: value } : ing));
  };

  const addTag = (tag) => {
    const t = tag.trim().toLowerCase();
    if (t && !tags.includes(t)) {
      setTags(prev => [...prev, t]);
    }
    setTagInput('');
  };

  const removeTag = (tag) => {
    setTags(prev => prev.filter(t => t !== tag));
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const cleanIngredients = ingredients.filter(i => i.name.trim());
      await onSave({
        name: name.trim(),
        description: description.trim(),
        meal_type: mealType,
        prep_time_minutes: prepTime ? parseInt(prepTime) : 0,
        tags,
        ingredients: cleanIngredients,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{recipe ? 'Edit Recipe' : 'Add Recipe'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="space-y-1.5">
            <Label>Meal Name</Label>
            <Input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Grilled Steak, Mashed Potatoes, Taco Tuesday..."
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="flex min-h-5 items-center">Type</Label>
              <Select value={mealType} onValueChange={setMealType}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MEAL_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="flex min-h-5 items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                Prep Time (min)
              </Label>
              <Input
                type="number"
                min="0"
                value={prepTime}
                onChange={e => setPrepTime(e.target.value)}
                placeholder="30"
                className="h-10"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="flex min-h-5 items-center">Description (optional)</Label>
            <Textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Any notes about this meal..."
              rows={2}
              className="resize-none min-h-20"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="flex min-h-5 items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-muted-foreground" />
              Tags
            </Label>
            <p className="text-xs text-muted-foreground">
              Add meal-time tags like "breakfast" or "dinner", or descriptive ones like "quick" or "healthy".
            </p>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {tags.map(tag => (
                <Badge
                  key={tag}
                  variant="secondary"
                  className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground text-xs"
                  onClick={() => removeTag(tag)}
                >
                  {tag} ×
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                placeholder="Add a tag..."
                className="h-10 text-sm"
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag(tagInput))}
              />
              <Button type="button" variant="outline" size="sm" className="h-10 px-4" onClick={() => addTag(tagInput)}>
                Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {SUGGESTED_TAGS.filter(t => !tags.includes(t)).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => addTag(t)}
                  className="text-xs px-2 py-0.5 rounded-full border border-dashed border-muted-foreground/40 text-muted-foreground hover:border-foreground hover:text-foreground transition-colors"
                >
                  + {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="flex min-h-5 items-center">Ingredients</Label>
            <div className="space-y-2">
              {ingredients.map((ing, index) => (
                <div key={index} className="grid grid-cols-[minmax(0,1fr)_5rem_5.5rem_2rem] gap-2 items-center">
                  <Input
                    value={ing.name}
                    onChange={e => updateIngredient(index, 'name', e.target.value)}
                    placeholder="Ingredient"
                    className="h-10 min-w-0 text-sm"
                  />
                  <Input
                    value={ing.quantity}
                    onChange={e => updateIngredient(index, 'quantity', e.target.value)}
                    placeholder="Qty"
                    className="h-10 w-full text-sm"
                  />
                  <Input
                    value={ing.unit}
                    onChange={e => updateIngredient(index, 'unit', e.target.value)}
                    placeholder="Unit"
                    className="h-10 w-full text-sm"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-10 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => removeIngredient(index)}
                    disabled={ingredients.length === 1}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full mt-2 h-10 border-dashed"
              onClick={addIngredient}
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              Add Ingredient
            </Button>
          </div>
        </div>

        <DialogFooter>
          {recipe && onDelete && (
            <Button
              variant="ghost"
              className="text-destructive hover:text-destructive hover:bg-destructive/10 mr-auto"
              onClick={() => { onDelete(recipe.id); onOpenChange(false); }}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={!name.trim() || saving}>
            {saving ? 'Saving...' : recipe ? 'Save Changes' : 'Add Recipe'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
