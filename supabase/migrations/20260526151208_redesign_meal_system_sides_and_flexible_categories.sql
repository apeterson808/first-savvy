/*
  # Meal System Redesign: Entree + Sides & Flexible Categories

  ## Summary
  This migration refactors the meal planning system in two key ways:

  1. **Category → Tags**: The hard `category` field (breakfast/lunch/dinner/snack) on recipes
     is replaced by a flexible tag system. The old category values are migrated into the `tags`
     array so no data is lost. A new `meal_type` hint column indicates if a recipe is best as
     an entree, side dish, or versatile.

  2. **Sides Support**: `meal_plan_entries` gets a new `sides` JSONB column that stores an array
     of side dishes per meal. Each side can reference a saved recipe or be a plain custom name.
     Structure: [{ recipe_id: uuid|null, custom_name: string }]

  ## Changes

  ### meal_recipes
  - Add `meal_type` column (text): 'entree' | 'side' | 'versatile', default 'versatile'
  - Migrate existing `category` values into `tags` array (so breakfast/dinner/etc become searchable tags)

  ### meal_plan_entries
  - Add `sides` column (jsonb): array of { recipe_id: uuid|null, custom_name: text }
*/

-- 1. Add meal_type hint to recipes
ALTER TABLE meal_recipes
  ADD COLUMN IF NOT EXISTS meal_type text NOT NULL DEFAULT 'versatile'
  CHECK (meal_type IN ('entree', 'side', 'versatile'));

-- 2. Migrate existing category values into tags (preserving existing tags, avoiding duplicates)
UPDATE meal_recipes
SET tags = (
  CASE
    WHEN category IS NOT NULL AND category != '' AND NOT (category = ANY(tags))
    THEN array_append(tags, category)
    ELSE tags
  END
)
WHERE category IS NOT NULL AND category != '';

-- 3. Add sides column to meal_plan_entries
ALTER TABLE meal_plan_entries
  ADD COLUMN IF NOT EXISTS sides jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 4. Add index for meal_type filtering
CREATE INDEX IF NOT EXISTS idx_meal_recipes_meal_type ON meal_recipes(meal_type);
