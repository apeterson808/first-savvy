import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import PersonNode from './nodes/PersonNode';
import BusinessNode from './nodes/BusinessNode';
import AddNode from './nodes/AddNode';

const NODE_W_PERSON = 128;
const NODE_W_BUSINESS = 176;
const NODE_H = 126;
const H_GAP = 40;
const V_GAP = 96;

const SPOUSE_ROLES = ['spouse_partner', 'spouse', 'partner'];

function buildWebLayout({ selfProfile, householdMembers, childProfiles, businessProfiles, ownerships, effectiveMap }) {
  const nodes = [];
  const edges = [];

  const selfNode = {
    id: `person-${selfProfile.id}`,
    type: 'person',
    data: { person: selfProfile, isSelf: true },
    x: 0,
    y: 0,
    w: NODE_W_PERSON,
    h: NODE_H,
  };
  nodes.push(selfNode);

  // Find spouse by role; fallback: if exactly one non-child adult member, treat as companion
  let spouse = householdMembers.find(m => SPOUSE_ROLES.includes(m.family_role));
  if (!spouse) {
    const adultMembers = householdMembers.filter(m => m.family_role !== 'child');
    if (adultMembers.length === 1) spouse = adultMembers[0];
  }

  let spouseNode = null;
  if (spouse) {
    const spouseX = NODE_W_PERSON + H_GAP * 2;
    spouseNode = {
      id: `person-${spouse.id}`,
      type: 'person',
      data: { person: spouse },
      x: spouseX,
      y: 0,
      w: NODE_W_PERSON,
      h: NODE_H,
    };
    nodes.push(spouseNode);
  }

  // Other household members (non-spouse) placed to the left
  const otherMembers = householdMembers.filter(m => m.id !== spouse?.id);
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

  // Couple midpoint — children will be centered below this
  const coupleRightEdge = spouseNode ? spouseNode.x + NODE_W_PERSON : NODE_W_PERSON;
  const parentMidX = coupleRightEdge / 2;
  const junctionY = NODE_H + V_GAP / 2;

  // Children row
  const childNodeIds = [];
  if (childProfiles.length > 0) {
    const totalChildWidth = childProfiles.length * NODE_W_PERSON + (childProfiles.length - 1) * H_GAP;
    const childStartX = parentMidX - totalChildWidth / 2;
    childProfiles.forEach((child, i) => {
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
    nodes.push({
      id: 'add-child',
      type: 'add',
      data: { label: 'Add Child', shape: 'circle' },
      x: childStartX + childProfiles.length * (NODE_W_PERSON + H_GAP),
      y: NODE_H + V_GAP,
      w: NODE_W_PERSON,
      h: NODE_H,
    });
  } else {
    nodes.push({
      id: 'add-child',
      type: 'add',
      data: { label: 'Add Child', shape: 'circle' },
      x: parentMidX - NODE_W_PERSON / 2,
      y: NODE_H + V_GAP,
      w: NODE_W_PERSON,
      h: NODE_H,
    });
  }

  // Businesses to the right of the couple
  const bizStartX = coupleRightEdge + H_GAP * 4;
  businessProfiles.forEach((biz, i) => {
    const bizOwnerships = ownerships.filter(o => o.business_profile_id === biz.id);
    const effectivePct = effectiveMap?.[biz.id] ?? null;
    nodes.push({
      id: `biz-${biz.id}`,
      type: 'business',
      data: { profile: biz, entity: biz.business_entity, ownerships: bizOwnerships, effectivePct },
      x: bizStartX + i * (NODE_W_BUSINESS + H_GAP),
      y: 0,
      w: NODE_W_BUSINESS,
      h: NODE_H,
    });
    const selfOwns = bizOwnerships.find(o => o.owner_type === 'profile' && o.household_profile_id === selfProfile.id);
    if (selfOwns) {
      edges.push({
        id: `owns-${selfProfile.id}-${biz.id}`,
        type: 'ownership',
        from: selfNode.id,
        to: `biz-${biz.id}`,
        label: `${parseFloat(selfOwns.ownership_percentage).toFixed(0)}%`,
      });
    }
  });
  nodes.push({
    id: 'add-business',
    type: 'add',
    data: { label: 'Add Business', shape: 'rect' },
    x: bizStartX + businessProfiles.length * (NODE_W_BUSINESS + H_GAP),
    y: 0,
    w: NODE_W_BUSINESS,
    h: NODE_H,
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
    spouseId: spouseNode?.id ?? null,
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
    strokeColor = '#f97316';
    strokeWidth = 1.5;
    strokeDash = '5,3';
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

// Proper family tree connectors: marriage bar + right-angle drops to children
function FamilyTreeConnector({ selfNode, spouseNode, childNodes, junctionY }) {
  if (!selfNode) return null;

  const lineColor = '#bfdbfe';
  const marriageColor = '#5eead4';
  const sw = 2.5;

  const selfCenterX = selfNode.x + selfNode.w / 2;
  const spouseCenterX = spouseNode ? spouseNode.x + spouseNode.w / 2 : selfCenterX;
  const parentMidX = (selfCenterX + spouseCenterX) / 2;
  const parentBottomY = selfNode.y + NODE_H;
  const coupleBarY = selfNode.y + NODE_H / 2;

  const lines = [];

  // Horizontal marriage bar between the two parents
  if (spouseNode) {
    lines.push(
      <line
        key="marriage-bar"
        x1={selfNode.x + selfNode.w}
        y1={coupleBarY}
        x2={spouseNode.x}
        y2={coupleBarY}
        stroke={marriageColor}
        strokeWidth={sw}
        strokeLinecap="round"
      />
    );
    // Ring icon at midpoint
    lines.push(
      <circle
        key="marriage-ring-outer"
        cx={parentMidX}
        cy={coupleBarY}
        r={6}
        fill="white"
        stroke={marriageColor}
        strokeWidth={2}
      />
    );
    lines.push(
      <circle
        key="marriage-ring-inner"
        cx={parentMidX}
        cy={coupleBarY}
        r={2.5}
        fill={marriageColor}
      />
    );
  }

  if (childNodes.length === 0) return <g>{lines}</g>;

  // Vertical drop from couple mid-bottom to junction
  lines.push(
    <line
      key="v-drop"
      x1={parentMidX}
      y1={parentBottomY}
      x2={parentMidX}
      y2={junctionY}
      stroke={lineColor}
      strokeWidth={sw}
      strokeLinecap="round"
    />
  );

  const childCenters = childNodes.map(c => c.x + c.w / 2);
  const leftmostX = Math.min(parentMidX, ...childCenters);
  const rightmostX = Math.max(parentMidX, ...childCenters);

  // Horizontal bar at junction
  if (leftmostX < rightmostX) {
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
  }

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
    lines.push(
      <circle
        key={`cdot-${i}`}
        cx={cx}
        cy={junctionY}
        r={3}
        fill={lineColor}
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
  onPersonClick,
  onBusinessClick,
  onAddPerson,
  onAddBusiness,
}) {
  const containerRef = useRef(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef(null);
  const lastTransform = useRef(transform);

  useEffect(() => { lastTransform.current = transform; }, [transform]);

  const { nodes, edges, bbox, treeData } = useMemo(() => {
    if (!selfProfile) return { nodes: [], edges: [], bbox: { minX: 0, minY: 0, maxX: 400, maxY: 300 }, treeData: null };
    return buildWebLayout({ selfProfile, householdMembers, childProfiles, businessProfiles, ownerships, effectiveMap });
  }, [selfProfile, householdMembers, childProfiles, businessProfiles, ownerships, effectiveMap]);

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
    setTransform({ x, y, scale });
  }, [bbox]);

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
    setTransform(prev => {
      const newScale = clampScale(prev.scale * delta);
      const ratio = newScale / prev.scale;
      return {
        scale: newScale,
        x: mouseX - ratio * (mouseX - prev.x),
        y: mouseY - ratio * (mouseY - prev.y),
      };
    });
  }, []);

  const handleMouseDown = useCallback((e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button')) return;
    setIsPanning(true);
    panStart.current = { x: e.clientX - lastTransform.current.x, y: e.clientY - lastTransform.current.y };
  }, []);

  const handleMouseMove = useCallback((e) => {
    if (!isPanning || !panStart.current) return;
    setTransform(prev => ({
      ...prev,
      x: e.clientX - panStart.current.x,
      y: e.clientY - panStart.current.y,
    }));
  }, [isPanning]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    panStart.current = null;
  }, []);

  const touchRef = useRef(null);
  const handleTouchStart = useCallback((e) => {
    if (e.touches.length === 1) {
      touchRef.current = { type: 'pan', x: e.touches[0].clientX - lastTransform.current.x, y: e.touches[0].clientY - lastTransform.current.y };
    } else if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      touchRef.current = { type: 'pinch', dist: Math.hypot(dx, dy), scale: lastTransform.current.scale };
    }
  }, []);

  const handleTouchMove = useCallback((e) => {
    e.preventDefault();
    if (!touchRef.current) return;
    if (touchRef.current.type === 'pan' && e.touches.length === 1) {
      setTransform(prev => ({
        ...prev,
        x: e.touches[0].clientX - touchRef.current.x,
        y: e.touches[0].clientY - touchRef.current.y,
      }));
    } else if (touchRef.current.type === 'pinch' && e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.hypot(dx, dy);
      const newScale = clampScale(touchRef.current.scale * (dist / touchRef.current.dist));
      setTransform(prev => ({ ...prev, scale: newScale }));
    }
  }, []);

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

  const { x: tx, y: ty, scale } = transform;

  // Resolve tree nodes for FamilyTreeConnector
  const treeConnectorProps = useMemo(() => {
    if (!treeData) return null;
    return {
      selfNode: nodeById[treeData.selfId] ?? null,
      spouseNode: treeData.spouseId ? (nodeById[treeData.spouseId] ?? null) : null,
      childNodes: treeData.childIds.map(id => nodeById[id]).filter(Boolean),
      junctionY: treeData.junctionY,
    };
  }, [treeData, nodeById]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none"
      style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)' }}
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
          <pattern id="dot-grid" x={tx % (24 * scale)} y={ty % (24 * scale)} width={24 * scale} height={24 * scale} patternUnits="userSpaceOnUse">
            <circle cx={scale} cy={scale} r="1" fill="#cbd5e1" opacity="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dot-grid)" />
      </svg>

      {/* Main canvas */}
      <div
        style={{ transform: `translate(${tx}px, ${ty}px) scale(${scale})`, transformOrigin: '0 0', position: 'absolute', top: 0, left: 0 }}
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
              {/* Curved edges: ownership and relationship only */}
              {edges.filter(e => e.type === 'ownership' || e.type === 'relationship').map(edge => (
                <CurvedEdge
                  key={edge.id}
                  fromNode={nodeById[edge.from]}
                  toNode={nodeById[edge.to]}
                  type={edge.type}
                  label={edge.label}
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
            {node.type === 'person' && (
              <PersonNode
                node={node.data}
                isActive={activeProfileId === (node.data.person?.id || node.data.childProfile?.id)}
                isSelf={node.data.isSelf}
                onClick={() => onPersonClick?.(node.data)}
              />
            )}
            {node.type === 'business' && (
              <BusinessNode
                node={node.data}
                onClick={() => onBusinessClick?.(node.data)}
              />
            )}
            {node.type === 'add' && (
              <AddNode
                label={node.data.label}
                shape={node.data.shape}
                onClick={() => node.data.shape === 'rect' ? onAddBusiness?.() : onAddPerson?.()}
              />
            )}
          </div>
        ))}
      </div>

      {/* Zoom controls */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-1 z-10">
        <div className="flex flex-col rounded-xl overflow-hidden border border-slate-200 shadow-md bg-white">
          <button
            onClick={() => setTransform(prev => ({ ...prev, scale: clampScale(prev.scale * 1.2) }))}
            className="w-9 h-9 flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-colors border-b border-slate-100"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => setTransform(prev => ({ ...prev, scale: clampScale(prev.scale * 0.8) }))}
            className="w-9 h-9 flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-colors border-b border-slate-100"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={fitToScreen}
            className="w-9 h-9 flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="w-9 h-5 flex items-center justify-center">
          <span className="text-[10px] text-slate-400 font-medium tabular-nums">{Math.round(scale * 100)}%</span>
        </div>
      </div>
    </div>
  );
}
