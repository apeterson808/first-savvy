import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import PersonNode from './nodes/PersonNode';
import BusinessNode from './nodes/BusinessNode';
import CoupleNode from './nodes/CoupleNode';
import AddNode from './nodes/AddNode';

const NODE_W_PERSON = 112;
const NODE_W_BUSINESS = 160;
const NODE_W_COUPLE = 248;
const NODE_H = 110;
const H_GAP = 32;
const V_GAP = 100;
const ADD_NODE_W = 80;
const ADD_NODE_H = 68;
const ADD_NODE_GAP = 40;

const SPOUSE_ROLES = ['spouse_partner', 'spouse', 'partner'];

function buildWebLayout({ selfProfile, householdMembers, childProfiles, businessProfiles, ownerships, effectiveMap, separatedCoParent, sharedChildren, pendingInvitations }) {
  const nodes = [];
  const edges = [];

  // Find spouse by role; fallback: if exactly one non-child adult member, treat as companion
  let spouse = householdMembers.find(m => SPOUSE_ROLES.includes(m.family_role));
  if (!spouse) {
    const adultMembers = householdMembers.filter(m => m.family_role !== 'child');
    if (adultMembers.length === 1) spouse = adultMembers[0];
  }

  let selfNode = null;
  let spouseNode = null;

  if (spouse) {
    const spouseIsPending = !!spouse.invitation_id && spouse.connection_status !== 'connected';
    // Single couple node containing both self and spouse
    selfNode = {
      id: `couple-${selfProfile.id}-${spouse.id}`,
      type: 'couple',
      data: { self: selfProfile, spouse, spouseIsPending },
      x: 0,
      y: 0,
      w: NODE_W_COUPLE,
      h: NODE_H,
    };
    nodes.push(selfNode);
    // spouseNode is conceptually part of the couple node; set for layout calculations
    spouseNode = null;
  } else {
    selfNode = {
      id: `person-${selfProfile.id}`,
      type: 'person',
      data: { person: selfProfile, isSelf: true },
      x: 0,
      y: 0,
      w: NODE_W_PERSON,
      h: NODE_H,
    };
    nodes.push(selfNode);
  }

  // Separated co-parent node (grayed out, positioned to the right)
  let separatedNode = null;
  if (separatedCoParent) {
    const sepX = NODE_W_COUPLE + H_GAP * 2;
    separatedNode = {
      id: `person-${separatedCoParent.id}`,
      type: 'person',
      data: { person: separatedCoParent },
      x: sepX,
      y: 0,
      w: NODE_W_PERSON,
      h: NODE_H,
      isSeparated: true,
    };
    nodes.push(separatedNode);
  }

  // Other household members (non-spouse) placed to the left
  const childUserIds = new Set(childProfiles.map(c => c.user_id).filter(Boolean));
  const otherMembers = householdMembers.filter(m => {
    if (m.family_role === 'child') return false;
    if (!spouse) return true;
    if (m.id === spouse.id) return false;
    if (spouse.linked_user_id && m.linked_user_id && m.linked_user_id === spouse.linked_user_id) return false;
    if (m.linked_user_id && childUserIds.has(m.linked_user_id)) return false;
    return true;
  });
  const selfNodeWidth = spouse ? NODE_W_COUPLE : NODE_W_PERSON;

  // Add-profile node (dashed, compact) to the right of self/couple with a straight horizontal branch line
  const addNodeId = `add-${selfProfile.id}`;
  const addNodeBaseX = separatedNode
    ? separatedNode.x + NODE_W_PERSON + ADD_NODE_GAP
    : selfNode.x + selfNodeWidth + ADD_NODE_GAP;
  // Vertically center the add node relative to the self/couple node
  const addNodeY = (NODE_H - ADD_NODE_H) / 2;
  nodes.push({
    id: addNodeId,
    type: 'add',
    data: { label: 'Add Profile' },
    x: addNodeBaseX,
    y: addNodeY,
    w: ADD_NODE_W,
    h: ADD_NODE_H,
  });
  edges.push({ id: `rel-${selfProfile.id}-add`, type: 'add', from: selfNode.id, to: addNodeId });
  otherMembers.forEach((member, i) => {
    nodes.push({
      id: `person-${member.id}`,
      type: 'person',
      data: { person: member },
      x: -(NODE_W_PERSON + H_GAP) * (i + 1),
      y: 0,
      w: NODE_W_PERSON,
      h: NODE_H,
    });
    edges.push({ id: `rel-${selfProfile.id}-${member.id}`, type: 'relationship', from: selfNode.id, to: `person-${member.id}` });
  });

  // Pending household invitations rendered as grayed-out nodes positioned further to the left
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
      type: 'person',
      data: { person: pseudoPerson, pendingInvitation: inv },
      x: -(NODE_W_PERSON + H_GAP) * (pendingStartIndex + i + 1),
      y: 0,
      w: NODE_W_PERSON,
      h: NODE_H,
      isPendingInvitation: true,
    });
    edges.push({ id: `rel-${selfProfile.id}-pending-${inv.id}`, type: 'relationship', from: selfNode.id, to: `pending-${inv.id}` });
  });

  // Couple midpoint — children will be centered below this
  const parentMidX = selfNodeWidth / 2;

  // For separated co-parents, center children between self and separated node
  const childrenMidX = separatedNode
    ? (selfNode.x + separatedNode.x + NODE_W_PERSON) / 2
    : parentMidX;
  const _ = childrenMidX; // keep reference for separated case

  const junctionY = NODE_H + V_GAP / 2;

  // Children row — include both own children and shared children from separation
  const allChildren = [...childProfiles];
  if (sharedChildren && sharedChildren.length > 0) {
    const existingIds = new Set(allChildren.map(c => c.id));
    sharedChildren.forEach(c => {
      if (!existingIds.has(c.id)) allChildren.push(c);
    });
  }

  const childNodeIds = [];
  if (allChildren.length > 0) {
    const totalChildWidth = allChildren.length * NODE_W_PERSON + (allChildren.length - 1) * H_GAP;
    const childStartX = childrenMidX - totalChildWidth / 2;
    allChildren.forEach((child, i) => {
      const cx = childStartX + i * (NODE_W_PERSON + H_GAP);
      const nodeId = `child-${child.id}`;
      nodes.push({
        id: nodeId,
        type: 'person',
        data: { childProfile: child },
        x: cx,
        y: NODE_H + V_GAP,
        w: NODE_W_PERSON,
        h: NODE_H,
      });
      childNodeIds.push(nodeId);
    });
  }

  // Businesses above the parents row
  const bizRowY = -(NODE_H + V_GAP);
  const bizStartX = 0;
  businessProfiles.forEach((biz, i) => {
    const bizOwnerships = ownerships.filter(o => o.business_profile_id === biz.id);
    const profileOwners = bizOwnerships.filter(o => o.owner_type === 'profile' && o.household_profile_id === selfProfile.id);
    const householdPct = profileOwners.reduce((sum, o) => sum + parseFloat(o.ownership_percentage || 0), 0);
    const effectivePct = householdPct > 0 ? householdPct : (effectiveMap?.[biz.id] ?? null);
    nodes.push({
      id: `biz-${biz.id}`,
      type: 'business',
      data: { profile: biz, entity: biz.business_entity, ownerships: bizOwnerships, effectivePct, canManage: biz.canManage !== false },
      x: bizStartX + i * (NODE_W_BUSINESS + H_GAP),
      y: bizRowY,
      w: NODE_W_BUSINESS,
      h: NODE_H,
    });
    if (profileOwners.length > 0) {
      edges.push({
        id: `owns-${selfProfile.id}-${biz.id}`,
        type: 'ownership',
        from: selfNode.id,
        to: `biz-${biz.id}`,
        label: `${householdPct.toFixed(0)}%`,
      });
    }
  });

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  nodes.forEach(n => {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.w);
    maxY = Math.max(maxY, n.y + n.h);
  });

  const treeData = {
    selfId: selfNode.id,
    spouseId: null,
    isCouple: !!spouse,
    childIds: childNodeIds,
    junctionY,
  };

  return { nodes, edges, bbox: { minX, minY, maxX, maxY }, treeData };
}

function getNodeCenter(node) {
  return { x: node.x + node.w / 2, y: node.y + node.h / 2 };
}

// Used only for ownership (dashed) and relationship edges
function CurvedEdge({ fromNode, toNode, type, label }) {
  if (!fromNode || !toNode) return null;
  const from = getNodeCenter(fromNode);
  const to = getNodeCenter(toNode);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const cx1 = from.x + dx * 0.5;
  const cy1 = from.y;
  const cx2 = from.x + dx * 0.5;
  const cy2 = to.y;

  let strokeColor = '#cbd5e1';
  let strokeWidth = 1.5;
  let strokeDash = '';

  if (type === 'ownership') {
    strokeColor = '#94a3b8';
    strokeWidth = 2;
    strokeDash = '';
  }

  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;

  return (
    <g>
      <path
        d={`M ${from.x} ${from.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${to.x} ${to.y}`}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDash || undefined}
        fill="none"
        strokeLinecap="round"
      />
      {label && (
        <g transform={`translate(${midX}, ${midY})`}>
          <rect x="-16" y="-9" width="32" height="18" rx="9" fill="white" stroke={strokeColor} strokeWidth="1" />
          <text x="0" y="4" textAnchor="middle" fontSize="9" fontWeight="600" fill={strokeColor}>{label}</text>
        </g>
      )}
    </g>
  );
}

// Straight horizontal dashed line from right edge of fromNode to left edge of toNode, at their shared mid-height
function AddEdge({ fromNode, toNode }) {
  if (!fromNode || !toNode) return null;
  const fromY = fromNode.y + fromNode.h / 2;
  const toY = toNode.y + toNode.h / 2;
  const midY = (fromY + toY) / 2;
  const x1 = fromNode.x + fromNode.w;
  const x2 = toNode.x;
  return (
    <line
      x1={x1} y1={midY} x2={x2} y2={midY}
      stroke="#cbd5e1"
      strokeWidth={1.5}
      strokeDasharray="5,4"
      strokeLinecap="round"
    />
  );
}

// Proper family tree connectors: marriage bar + right-angle drops to children
function FamilyTreeConnector({ selfNode, spouseNode, childNodes, junctionY, isCouple }) {
  if (!selfNode) return null;

  const lineColor = '#94a3b8';
  const sw = 2;

  const selfCenterX = selfNode.x + selfNode.w / 2;
  const parentMidX = selfCenterX;
  const parentBottomY = selfNode.y + NODE_H;

  const lines = [];

  if (childNodes.length > 0) {
    // Drop from bottom center of self/couple node down to junction
    lines.push(
      <line
        key="v-stem"
        x1={parentMidX}
        y1={parentBottomY}
        x2={parentMidX}
        y2={junctionY}
        stroke={lineColor}
        strokeWidth={sw}
        strokeLinecap="round"
      />
    );
  }

  if (childNodes.length === 0) return <g>{lines}</g>;

  const childCenters = childNodes.map(c => c.x + c.w / 2);
  const stemX = parentMidX;
  const leftmostX = Math.min(stemX, ...childCenters);
  const rightmostX = Math.max(stemX, ...childCenters);

  // Horizontal junction bar spanning all children
  lines.push(
    <line
      key="h-bar"
      x1={leftmostX}
      y1={junctionY}
      x2={rightmostX}
      y2={junctionY}
      stroke={lineColor}
      strokeWidth={sw}
      strokeLinecap="round"
    />
  );

  // Vertical drops from junction down to each child's top edge
  childNodes.forEach((child, i) => {
    const cx = child.x + child.w / 2;
    lines.push(
      <line
        key={`cd-${i}`}
        x1={cx}
        y1={junctionY}
        x2={cx}
        y2={child.y}
        stroke={lineColor}
        strokeWidth={sw}
        strokeLinecap="round"
      />
    );
  });

  return <g>{lines}</g>;
}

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
  onAcceptInvitation,
  onAddProfile,
}) {
  const containerRef = useRef(null);
  const [transform, setTransform] = useState(null);
  const safeSetTransform = useCallback((updater) => {
    setTransform(prev => {
      const safe = prev ?? { x: 0, y: 0, scale: 1 };
      const next = typeof updater === 'function' ? updater(safe) : updater;
      if (!next || typeof next.x !== 'number' || isNaN(next.x) || isNaN(next.y) || isNaN(next.scale)) return safe;
      return next;
    });
  }, []);
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef(null);
  const lastTransform = useRef(transform ?? { x: 0, y: 0, scale: 1 });

  useEffect(() => { lastTransform.current = transform; }, [transform]);

  const { nodes, edges, bbox, treeData } = useMemo(() => {
    if (!selfProfile) return { nodes: [], edges: [], bbox: { minX: 0, minY: 0, maxX: 400, maxY: 300 }, treeData: null };
    return buildWebLayout({ selfProfile, householdMembers, childProfiles, businessProfiles, ownerships, effectiveMap, separatedCoParent, sharedChildren, pendingInvitations });
  }, [selfProfile, householdMembers, childProfiles, businessProfiles, ownerships, effectiveMap, separatedCoParent, sharedChildren, pendingInvitations]);

  const nodeById = useMemo(() => {
    const map = {};
    nodes.forEach(n => { map[n.id] = n; });
    return map;
  }, [nodes]);

  const fitToScreen = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const { width, height } = container.getBoundingClientRect();
    const contentW = bbox.maxX - bbox.minX + 80;
    const contentH = bbox.maxY - bbox.minY + 80;
    const scale = Math.min(width / contentW, height / contentH, 1.5);
    const x = (width - contentW * scale) / 2 - bbox.minX * scale + 40 * scale;
    const y = (height - contentH * scale) / 2 - bbox.minY * scale + 40 * scale;
    safeSetTransform({ x, y, scale });
  }, [bbox, safeSetTransform]);

  useEffect(() => {
    const timer = setTimeout(fitToScreen, 100);
    return () => clearTimeout(timer);
  }, [fitToScreen]);

  const clampScale = (s) => Math.min(2, Math.max(0.3, s));

  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    safeSetTransform(prev => {
      const newScale = clampScale(prev.scale * delta);
      const ratio = newScale / prev.scale;
      return {
        scale: newScale,
        x: mouseX - ratio * (mouseX - prev.x),
        y: mouseY - ratio * (mouseY - prev.y),
      };
    });
  }, [safeSetTransform]);

  const handleMouseDown = useCallback((e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button')) return;
    setIsPanning(true);
    const lt = lastTransform.current ?? { x: 0, y: 0, scale: 1 };
    panStart.current = { x: e.clientX - lt.x, y: e.clientY - lt.y };
  }, []);

  const handleMouseMove = useCallback((e) => {
    if (!isPanning || !panStart.current) return;
    safeSetTransform(prev => ({
      ...prev,
      x: e.clientX - panStart.current.x,
      y: e.clientY - panStart.current.y,
    }));
  }, [isPanning, safeSetTransform]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    panStart.current = null;
  }, []);

  const touchRef = useRef(null);
  const handleTouchStart = useCallback((e) => {
    if (e.touches.length === 1) {
      const lt = lastTransform.current ?? { x: 0, y: 0, scale: 1 };
      touchRef.current = { type: 'pan', x: e.touches[0].clientX - lt.x, y: e.touches[0].clientY - lt.y };
    } else if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const lt = lastTransform.current ?? { x: 0, y: 0, scale: 1 };
      touchRef.current = { type: 'pinch', dist: Math.hypot(dx, dy), scale: lt.scale };
    }
  }, []);

  const handleTouchMove = useCallback((e) => {
    e.preventDefault();
    if (!touchRef.current) return;
    if (touchRef.current.type === 'pan' && e.touches.length === 1) {
      safeSetTransform(prev => ({
        ...prev,
        x: e.touches[0].clientX - touchRef.current.x,
        y: e.touches[0].clientY - touchRef.current.y,
      }));
    } else if (touchRef.current.type === 'pinch' && e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.hypot(dx, dy);
      const newScale = clampScale(touchRef.current.scale * (dist / touchRef.current.dist));
      safeSetTransform(prev => ({ ...prev, scale: newScale }));
    }
  }, [safeSetTransform]);

  const handleTouchEnd = useCallback(() => { touchRef.current = null; }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchmove', handleTouchMove);
    };
  }, [handleWheel, handleTouchMove]);

  const { x: tx, y: ty, scale } = transform ?? { x: 0, y: 0, scale: 1 };

  // Resolve tree nodes for FamilyTreeConnector
  const treeConnectorProps = useMemo(() => {
    if (!treeData) return null;
    return {
      selfNode: nodeById[treeData.selfId] ?? null,
      spouseNode: null,
      isCouple: treeData.isCouple,
      childNodes: treeData.childIds.map(id => nodeById[id]).filter(Boolean),
      junctionY: treeData.junctionY,
    };
  }, [treeData, nodeById]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-slate-50 select-none"
      style={{ cursor: isPanning ? 'grabbing' : 'grab' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Dot grid background */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="dot-grid" x={((tx % (20 * scale)) + 20 * scale) % (20 * scale)} y={((ty % (20 * scale)) + 20 * scale) % (20 * scale)} width={20 * scale} height={20 * scale} patternUnits="userSpaceOnUse">
            <circle cx={scale} cy={scale} r="0.8" fill="#e2e8f0" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dot-grid)" />
      </svg>

      {/* Main canvas */}
      <div
        style={{ transform: `translate(${tx}px, ${ty}px) scale(${scale})`, transformOrigin: '0 0', position: 'absolute', top: 0, left: 0, visibility: transform ? 'visible' : 'hidden' }}
      >
        {/* SVG edges layer */}
        {nodes.length > 0 && (
          <svg
            style={{
              position: 'absolute',
              top: bbox.minY - 40,
              left: bbox.minX - 40,
              width: bbox.maxX - bbox.minX + 80,
              height: bbox.maxY - bbox.minY + 80,
              overflow: 'visible',
              pointerEvents: 'none',
            }}
          >
            <g transform={`translate(${-(bbox.minX - 40)}, ${-(bbox.minY - 40)})`}>
              {/* Family tree connectors (marriage bar + right-angle drops) */}
              {treeConnectorProps && (
                <FamilyTreeConnector {...treeConnectorProps} />
              )}
              {/* Curved edges: ownership and relationship */}
              {edges.filter(e => e.type === 'ownership' || e.type === 'relationship').map(edge => (
                <CurvedEdge
                  key={edge.id}
                  fromNode={nodeById[edge.from]}
                  toNode={nodeById[edge.to]}
                  type={edge.type}
                  label={edge.label}
                />
              ))}
              {/* Straight dashed line to add node */}
              {edges.filter(e => e.type === 'add').map(edge => (
                <AddEdge
                  key={edge.id}
                  fromNode={nodeById[edge.from]}
                  toNode={nodeById[edge.to]}
                />
              ))}
            </g>
          </svg>
        )}

        {/* Node layer */}
        {nodes.map(node => (
          <div
            key={node.id}
            style={{ position: 'absolute', left: node.x, top: node.y, width: node.w }}
          >
            {node.type === 'couple' && (
              <CoupleNode
                selfProfile={node.data.self}
                spouseProfile={node.data.spouse}
                spouseIsPending={node.data.spouseIsPending}
                isActive={activeProfileId === node.data.self.id}
                onClick={() => onPersonClick?.({ person: node.data.self, isSelf: true })}
              />
            )}
            {node.type === 'person' && (
              <PersonNode
                node={node.data}
                isActive={activeProfileId === (node.data.person?.id || node.data.childProfile?.id)}
                isSelf={node.data.isSelf}
                isLocked={!node.data.isSelf && !node.data.childProfile && node.data.person?.linked_user_id
                  ? memberAccessMap[node.data.person.linked_user_id] === false
                  : false}
                isSeparated={node.isSeparated}
                isPendingInvitation={node.isPendingInvitation}
                onClick={() => {
                  if (node.isPendingInvitation && onAcceptInvitation) {
                    onAcceptInvitation(node.data.pendingInvitation.id);
                  } else {
                    onPersonClick?.(node.data);
                  }
                }}
              />
            )}
            {node.type === 'business' && (
              <BusinessNode
                node={node.data}
                canManage={node.data.canManage !== false}
                onClick={() => onBusinessClick?.(node.data)}
                onDelete={(!node.data.entity?.entity_type || !node.data.entity?.ein)
                  ? () => onBusinessDelete?.(node.data)
                  : undefined}
              />
            )}
            {node.type === 'add' && (
              <AddNode shape="canvas" label={node.data.label} onClick={() => onAddProfile?.()} />
            )}
          </div>
        ))}
      </div>

      {/* Zoom controls */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-1.5 z-10">
        <button
          onClick={() => safeSetTransform(prev => ({ ...prev, scale: clampScale(prev.scale * 1.2) }))}
          className="w-8 h-8 bg-white rounded-lg border border-slate-200 shadow-sm flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => safeSetTransform(prev => ({ ...prev, scale: clampScale(prev.scale * 0.8) }))}
          className="w-8 h-8 bg-white rounded-lg border border-slate-200 shadow-sm flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={fitToScreen}
          className="w-8 h-8 bg-white rounded-lg border border-slate-200 shadow-sm flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <div className="w-8 h-6 flex items-center justify-center">
          <span className="text-[10px] text-slate-400 font-medium">{Math.round(scale * 100)}%</span>
        </div>
      </div>
    </div>
  );
}
