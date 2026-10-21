import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import ReactFlow, {
  Background,
  Controls,
  Panel,
  applyNodeChanges,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { nodeTypes } from './nodes/RFNodes';
import { computeAutoEdges } from './autoRoute';
import EdgeSideSelector from './EdgeSideSelector';
import { loadNodePositions, saveNodePosition, loadEdgeSides, saveEdgeSides } from '@/api/familyWebPositions';

const NODE_W_PERSON = 112;
const NODE_W_BUSINESS = 160;
const NODE_W_COUPLE = 248;
const NODE_H = 110;
const H_GAP = 32;
const V_GAP = 100;
const ADD_NODE_W = 80;
const ADD_NODE_H = 68;
const ADD_NODE_GAP = 40;
const SNAP_GRID = 20;

const SPOUSE_ROLES = ['spouse_partner', 'spouse', 'partner'];

function snap(v) {
  return Math.round(v / SNAP_GRID) * SNAP_GRID;
}

function computeSeedLayout({ selfProfile, householdMembers, childProfiles, businessProfiles, ownerships, effectiveMap, separatedCoParent, sharedChildren, pendingInvitations, householdName }) {
  const nodes = [];
  const edges = [];

  let spouse = householdMembers.find((m) => SPOUSE_ROLES.includes(m.family_role));
  if (!spouse) {
    const adultMembers = householdMembers.filter((m) => m.family_role !== 'child');
    if (adultMembers.length === 1) spouse = adultMembers[0];
  }

  let selfNode = null;
  if (spouse) {
    const spouseIsPending = !!spouse.invitation_id && spouse.connection_status !== 'connected';
    selfNode = {
      id: `couple-${selfProfile.id}-${spouse.id}`,
      type: 'coupleRF',
      position: { x: 0, y: 0 },
      data: {
        self: selfProfile,
        spouse,
        spouseIsPending,
        householdName,
        nodeType: 'couple',
      },
    };
    nodes.push(selfNode);
  } else {
    selfNode = {
      id: `person-${selfProfile.id}`,
      type: 'personRF',
      position: { x: 0, y: 0 },
      data: {
        nodeData: { person: selfProfile, isSelf: true },
        isSelf: true,
        nodeType: 'person',
        entityId: selfProfile.id,
      },
    };
    nodes.push(selfNode);
  }

  let separatedNode = null;
  if (separatedCoParent) {
    const sepX = NODE_W_COUPLE + H_GAP * 2;
    separatedNode = {
      id: `person-${separatedCoParent.id}`,
      type: 'personRF',
      position: { x: sepX, y: 0 },
      data: {
        nodeData: { person: separatedCoParent },
        isSeparated: true,
        nodeType: 'person',
        entityId: separatedCoParent.id,
      },
    };
    nodes.push(separatedNode);
  }

  const childUserIds = new Set(childProfiles.map((c) => c.user_id).filter(Boolean));
  const otherMembers = householdMembers.filter((m) => {
    if (m.family_role === 'child') return false;
    if (!spouse) return true;
    if (m.id === spouse.id) return false;
    if (spouse.linked_user_id && m.linked_user_id && m.linked_user_id === spouse.linked_user_id) return false;
    if (m.linked_user_id && childUserIds.has(m.linked_user_id)) return false;
    return true;
  });
  const selfNodeWidth = spouse ? NODE_W_COUPLE : NODE_W_PERSON;

  const addNodeId = `add-${selfProfile.id}`;
  const addNodeBaseX = separatedNode
    ? separatedNode.position.x + NODE_W_PERSON + ADD_NODE_GAP
    : selfNode.position.x + selfNodeWidth + ADD_NODE_GAP;
  const addNodeY = (NODE_H - ADD_NODE_H) / 2;
  nodes.push({
    id: addNodeId,
    type: 'addRF',
    position: { x: addNodeBaseX, y: addNodeY },
    data: {
      label: 'Add Profile',
      onClick: null,
      nodeType: 'add',
      entityId: selfProfile.id,
    },
  });
  edges.push({ id: `rel-${selfProfile.id}-add`, source: selfNode.id, target: addNodeId, type: 'smoothstep', className: 'rf-edge-add' });

  otherMembers.forEach((member, i) => {
    nodes.push({
      id: `person-${member.id}`,
      type: 'personRF',
      position: { x: -(NODE_W_PERSON + H_GAP) * (i + 1), y: 0 },
      data: {
        nodeData: { person: member },
        nodeType: 'person',
        entityId: member.id,
      },
    });
    edges.push({ id: `rel-${selfProfile.id}-${member.id}`, source: selfNode.id, target: `person-${member.id}`, type: 'smoothstep' });
  });

  const pendingStartIndex = otherMembers.length;
  (pendingInvitations || []).forEach((inv, i) => {
    const inviterProfile = inv.inviter_profile || {};
    const pseudoPerson = {
      id: `pending-${inv.id}`,
      display_name: inviterProfile.display_name || inviterProfile.household_name || 'Pending Invitation',
      family_role: inv.relationship_type || 'other',
      avatar_url: inviterProfile.avatar_url || null,
    };
    nodes.push({
      id: `pending-${inv.id}`,
      type: 'personRF',
      position: { x: -(NODE_W_PERSON + H_GAP) * (pendingStartIndex + i + 1), y: 0 },
      data: {
        nodeData: { person: pseudoPerson, pendingInvitation: inv },
        isPendingInvitation: true,
        nodeType: 'person',
        entityId: inv.id,
      },
    });
    edges.push({ id: `rel-${selfProfile.id}-pending-${inv.id}`, source: selfNode.id, target: `pending-${inv.id}`, type: 'smoothstep' });
  });

  const parentMidX = selfNodeWidth / 2;
  const childrenMidX = separatedNode
    ? (selfNode.position.x + separatedNode.position.x + NODE_W_PERSON) / 2
    : parentMidX;

  const allChildren = [...childProfiles];
  if (sharedChildren && sharedChildren.length > 0) {
    const existingIds = new Set(allChildren.map((c) => c.id));
    sharedChildren.forEach((c) => {
      if (!existingIds.has(c.id)) allChildren.push(c);
    });
  }

  if (allChildren.length > 0) {
    const totalChildWidth = allChildren.length * NODE_W_PERSON + (allChildren.length - 1) * H_GAP;
    const childStartX = childrenMidX - totalChildWidth / 2;
    allChildren.forEach((child, i) => {
      const cx = childStartX + i * (NODE_W_PERSON + H_GAP);
      const nodeId = `child-${child.id}`;
      nodes.push({
        id: nodeId,
        type: 'personRF',
        position: { x: cx, y: NODE_H + V_GAP },
        data: {
          nodeData: { childProfile: child },
          nodeType: 'person',
          entityId: child.id,
        },
      });
      edges.push({ id: `parent-child-${selfNode.id}-${child.id}`, source: selfNode.id, target: nodeId, type: 'smoothstep' });
    });
  }

  const bizRowY = -(NODE_H + V_GAP);
  businessProfiles.forEach((biz, i) => {
    const bizOwnerships = ownerships.filter((o) => o.business_profile_id === biz.id);
    const profileOwners = bizOwnerships.filter((o) => o.owner_type === 'profile' && o.household_profile_id === selfProfile.id);
    const householdPct = profileOwners.reduce((sum, o) => sum + parseFloat(o.ownership_percentage || 0), 0);
    const effectivePct = householdPct > 0 ? householdPct : (effectiveMap?.[biz.id] ?? null);
    nodes.push({
      id: `biz-${biz.id}`,
      type: 'businessRF',
      position: { x: i * (NODE_W_BUSINESS + H_GAP), y: bizRowY },
      data: {
        nodeData: {
          profile: biz,
          entity: biz.business_entity,
          ownerships: bizOwnerships,
          effectivePct,
          canManage: biz.canManage !== false,
        },
        canManage: biz.canManage !== false,
        nodeType: 'business',
        entityId: biz.id,
      },
    });
    if (profileOwners.length > 0) {
      edges.push({
        id: `owns-${selfProfile.id}-${biz.id}`,
        source: selfNode.id,
        target: `biz-${biz.id}`,
        type: 'smoothstep',
        label: `${householdPct.toFixed(0)}%`,
      });
    }
  });

  return { nodes, edges };
}

const defaultEdgeOptions = {
  type: 'smoothstep',
  style: { stroke: '#94a3b8', strokeWidth: 2 },
  pathOptions: { borderRadius: 16 },
  interactionWidth: 24,
};

export default function FamilyWebCanvas({
  selfProfile,
  householdMembers = [],
  childProfiles = [],
  businessProfiles = [],
  ownerships = [],
  effectiveMap = {},
  activeProfileId,
  memberAccessMap = {},
  onPersonClick,
  onBusinessClick,
  onBusinessDelete,
  separatedCoParent = null,
  sharedChildren = [],
  pendingInvitations = [],
  householdName = '',
  onAcceptInvitation,
  onAddProfile,
}) {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [positionsLoaded, setPositionsLoaded] = useState(false);
  const [edgeSidesMap, setEdgeSidesMap] = useState({});

  const debounceTimers = useRef({});
  const profileId = selfProfile?.id;

  const { nodes: seedNodes, edges: seedEdges } = useMemo(
    () => computeSeedLayout({ selfProfile, householdMembers, childProfiles, businessProfiles, ownerships, effectiveMap, separatedCoParent, sharedChildren, pendingInvitations, householdName }),
    [selfProfile, householdMembers, childProfiles, businessProfiles, ownerships, effectiveMap, separatedCoParent, sharedChildren, pendingInvitations, householdName]
  );

  useEffect(() => {
    if (!profileId) return;

    let cancelled = false;
    (async () => {
      try {
        const [savedPositions, savedEdgeSides] = await Promise.all([
          loadNodePositions(profileId),
          loadEdgeSides(profileId),
        ]);

        if (cancelled) return;

        const posMap = {};
        savedPositions.forEach((p) => {
          posMap[p.node_id] = { x: p.pos_x, y: p.pos_y };
        });

        const esMap = {};
        savedEdgeSides.forEach((e) => {
          esMap[e.edge_id] = e;
        });
        setEdgeSidesMap(esMap);

        const mergedNodes = seedNodes.map((n) => {
          const saved = posMap[n.id];
          if (saved) {
            return { ...n, position: { x: saved.x, y: saved.y } };
          }
          return n;
        });

        setNodes(mergedNodes);
        setPositionsLoaded(true);
      } catch {
        if (!cancelled) {
          setNodes(seedNodes);
          setPositionsLoaded(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [profileId, seedNodes]);

  const computeEdgesWithAutoRoute = useCallback(
    (currentNodes, currentEdges) => {
      return computeAutoEdges(currentNodes, currentEdges, edgeSidesMap);
    },
    [edgeSidesMap]
  );

  useEffect(() => {
    if (!positionsLoaded) return;
    const routed = computeEdgesWithAutoRoute(nodes, seedEdges);
    setEdges(routed);
  }, [seedEdges, nodes, positionsLoaded, computeEdgesWithAutoRoute]);

  const onNodesChange = useCallback(
    (changes) => {
      setNodes((prev) => {
        const next = applyNodeChanges(changes, prev);
        return next;
      });
    },
    []
  );

  useEffect(() => {
    if (!positionsLoaded || !profileId) return;
    nodes.forEach((node) => {
      const x = snap(node.position.x);
      const y = snap(node.position.y);
      if (x === snap(node.position.x) && y === snap(node.position.y)) {
        const timerKey = node.id;
        if (debounceTimers.current[timerKey]) clearTimeout(debounceTimers.current[timerKey]);
        debounceTimers.current[timerKey] = setTimeout(() => {
          saveNodePosition(profileId, node.id, node.data.nodeType || 'person', node.data.entityId || null, x, y).catch(() => {});
        }, 800);
      }
    });
  }, [nodes, profileId, positionsLoaded]);

  const handleEdgeClick = useCallback((event, edge) => {
    event.stopPropagation();
    setSelectedEdgeId(edge.id);
  }, []);

  const handlePaneClick = useCallback(() => {
    setSelectedEdgeId(null);
  }, []);

  const handleSideChange = useCallback(
    (edgeId, which, side) => {
      setEdges((prev) =>
        prev.map((e) => {
          if (e.id !== edgeId) return e;
          if (which === 'source') return { ...e, sourceHandle: side };
          return { ...e, targetHandle: side };
        })
      );
    },
    []
  );

  const handleSideChangeComplete = useCallback(
    (edgeId, which, side) => {
      if (!profileId) return;
      const edge = edges.find((e) => e.id === edgeId);
      if (!edge) return;
      const current = edgeSidesMap[edgeId] || { source_side: null, target_side: null };
      const sourceSide = which === 'source' ? side : current.source_side;
      const targetSide = which === 'target' ? side : current.target_side;
      const newMap = {
        ...edgeSidesMap,
        [edgeId]: { source_side: sourceSide, target_side: targetSide, source_node_id: edge.source, target_node_id: edge.target },
      };
      setEdgeSidesMap(newMap);
      saveEdgeSides(profileId, edgeId, edge.source, edge.target, sourceSide, targetSide).catch(() => {});
    },
    [edges, edgeSidesMap, profileId]
  );

  const decoratedNodes = useMemo(() => {
    return nodes.map((node) => {
      const data = { ...node.data };

      if (node.type === 'personRF') {
        const nd = data.nodeData;
        if (nd.pendingInvitation && onAcceptInvitation) {
          data.onClick = () => onAcceptInvitation(nd.pendingInvitation.id);
        } else {
          data.onClick = () => onPersonClick?.(nd);
        }
        data.isActive = activeProfileId === (nd.person?.id || nd.childProfile?.id);
        data.isLocked = !nd.isSelf && !nd.childProfile && nd.person?.linked_user_id
          ? memberAccessMap[nd.person.linked_user_id] === false
          : false;
      } else if (node.type === 'coupleRF') {
        data.onClick = () => onPersonClick?.({ person: data.self, isSelf: true });
        data.isActive = activeProfileId === data.self?.id;
        data.householdName = householdName;
      } else if (node.type === 'businessRF') {
        data.onClick = () => onBusinessClick?.(data.nodeData);
        data.onDelete = (!data.nodeData?.entity?.entity_type || !data.nodeData?.entity?.ein)
          ? () => onBusinessDelete?.(data.nodeData)
          : undefined;
      } else if (node.type === 'addRF') {
        data.onClick = () => onAddProfile?.();
      }

      return { ...node, data };
    });
  }, [nodes, activeProfileId, memberAccessMap, householdName, onPersonClick, onBusinessClick, onBusinessDelete, onAcceptInvitation, onAddProfile]);

  const styledEdges = useMemo(() => {
    return edges.map((e) => {
      if (e.id === selectedEdgeId) {
        return { ...e, style: { ...defaultEdgeOptions.style, stroke: '#3b82f6', strokeWidth: 3 }, selected: true };
      }
      if (e.id?.includes('-add')) {
        return { ...e, style: { stroke: '#cbd5e1', strokeWidth: 1.5, strokeDasharray: '5,4' } };
      }
      return { ...e, style: defaultEdgeOptions.style };
    });
  }, [edges, selectedEdgeId]);

  if (!positionsLoaded) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      <ReactFlow
        nodes={decoratedNodes}
        edges={styledEdges}
        onNodesChange={onNodesChange}
        onEdgeClick={handleEdgeClick}
        onPaneClick={handlePaneClick}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        snapToGrid
        snapGrid={[SNAP_GRID, SNAP_GRID]}
        minZoom={0.2}
        maxZoom={2}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        proOptions={{ hideAttribution: true }}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable
      >
        <Background color="#e2e8f0" gap={20} variant="dots" />
        <Controls showInteractive={false} />
        {selectedEdgeId && (
          <EdgeSideSelector
            edgeId={selectedEdgeId}
            nodes={nodes}
            edges={styledEdges}
            onSideChange={handleSideChange}
            onSideChangeComplete={handleSideChangeComplete}
          />
        )}
      </ReactFlow>
    </div>
  );
}
