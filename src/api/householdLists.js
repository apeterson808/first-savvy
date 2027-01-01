import { supabase } from './supabaseClient';

export const householdListsAPI = {
  async getLists(profileId) {
    const { data, error } = await supabase
      .from('household_lists')
      .select('*')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  },

  // Returns the family's single grocery list, creating it on first use.
  async getOrCreateGroceryList(profileId) {
    const { data: existing, error: findError } = await supabase
      .from('household_lists')
      .select('*')
      .eq('profile_id', profileId)
      .eq('list_type', 'grocery')
      .maybeSingle();
    if (findError) throw findError;
    if (existing) return existing;

    const { data: created, error: insertError } = await supabase
      .from('household_lists')
      .insert({ profile_id: profileId, name: 'Grocery', list_type: 'grocery' })
      .select()
      .single();
    if (insertError) {
      // Two tabs creating it at the same time — fetch the winner's row.
      const { data: raced } = await supabase
        .from('household_lists')
        .select('*')
        .eq('profile_id', profileId)
        .eq('list_type', 'grocery')
        .maybeSingle();
      if (raced) return raced;
      throw insertError;
    }
    return created;
  },

  async createList(profileId, { name, listType = 'custom', tripId = null }) {
    const { data, error } = await supabase
      .from('household_lists')
      .insert({
        profile_id: profileId,
        name,
        list_type: listType,
        trip_id: tripId,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateList(listId, updates) {
    const { data, error } = await supabase
      .from('household_lists')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', listId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteList(listId) {
    const { error } = await supabase.from('household_lists').delete().eq('id', listId);
    if (error) throw error;
  },

  async getItems(listId) {
    const { data, error } = await supabase
      .from('household_list_items')
      .select('*')
      .eq('list_id', listId)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  },

  async addItem(listId, { title, quantity = null, source = 'manual', addedBy = null, position = 0 }) {
    const { data, error } = await supabase
      .from('household_list_items')
      .insert({ list_id: listId, title, quantity, source, added_by: addedBy, position })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateItem(itemId, updates) {
    const { data, error } = await supabase
      .from('household_list_items')
      .update(updates)
      .eq('id', itemId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async toggleItem(itemId, is_checked) {
    const { data, error } = await supabase
      .from('household_list_items')
      .update({ is_checked })
      .eq('id', itemId);
    if (error) throw error;
    return data;
  },

  async deleteItem(itemId) {
    const { error } = await supabase.from('household_list_items').delete().eq('id', itemId);
    if (error) throw error;
  },

  async deleteCheckedItems(listId) {
    const { error } = await supabase
      .from('household_list_items')
      .delete()
      .eq('list_id', listId)
      .eq('is_checked', true);
    if (error) throw error;
  },
};
