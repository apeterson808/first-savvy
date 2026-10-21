import { supabase } from './supabaseClient';

export async function loadNodePositions(profileId) {
  const { data, error } = await supabase
    .from('family_web_node_positions')
    .select('*')
    .eq('profile_id', profileId);
  if (error) throw error;
  return data || [];
}

export async function saveNodePosition(profileId, nodeId, nodeType, entityId, x, y) {
  const { error } = await supabase
    .from('family_web_node_positions')
    .upsert(
      {
        profile_id: profileId,
        node_id: nodeId,
        node_type: nodeType,
        entity_id: entityId,
        pos_x: Math.round(x),
        pos_y: Math.round(y),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'profile_id,node_id' }
    );
  if (error) throw error;
}

export async function loadEdgeSides(profileId) {
  const { data, error } = await supabase
    .from('family_web_edge_sides')
    .select('*')
    .eq('profile_id', profileId);
  if (error) throw error;
  return data || [];
}

export async function saveEdgeSides(profileId, edgeId, sourceNodeId, targetNodeId, sourceSide, targetSide) {
  const { error } = await supabase
    .from('family_web_edge_sides')
    .upsert(
      {
        profile_id: profileId,
        edge_id: edgeId,
        source_node_id: sourceNodeId,
        target_node_id: targetNodeId,
        source_side: sourceSide,
        target_side: targetSide,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'profile_id,edge_id' }
    );
  if (error) throw error;
}
