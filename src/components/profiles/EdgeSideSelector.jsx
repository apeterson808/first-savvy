import { useState, useEffect, useCallback, useRef } from 'react';
import { useStore } from 'reactflow';
import { getHandlePosition, nearestSide } from './autoRoute';

const KNOB_SIZE = 16;

function Knob({ screenX, screenY, color, onDragStart, side }) {
  return (
    <div
      onMouseDown={onDragStart}
      style={{
        position: 'absolute',
        left: screenX - KNOB_SIZE / 2,
        top: screenY - KNOB_SIZE / 2,
        width: KNOB_SIZE,
        height: KNOB_SIZE,
        borderRadius: '50%',
        background: color,
        border: '2px solid white',
        boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
        cursor: 'grab',
        pointerEvents: 'all',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'transform 0.1s',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.25)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
      title={`Drag to change attachment side (currently: ${side})`}
    >
      <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'white' }} />
    </div>
  );
}

export default function EdgeSideSelector({ edgeId, nodes, edges, onSideChange, onSideChangeComplete }) {
  const transform = useStore((s) => s.transform);
  const [tx, ty, zoom] = transform;
  const [dragging, setDragging] = useState(null);
  const lastPosRef = useRef({ x: 0, y: 0 });
  const callbacksRef = useRef({ onSideChange, onSideChangeComplete });

  callbacksRef.current = { onSideChange, onSideChangeComplete };

  const edge = edges.find((e) => e.id === edgeId);
  const sourceNode = edge ? nodes.find((n) => n.id === edge.source) : null;
  const targetNode = edge ? nodes.find((n) => n.id === edge.target) : null;

  const toCanvas = useCallback(
    (clientX, clientY) => {
      const el = document.querySelector('.react-flow');
      if (!el) return { x: 0, y: 0 };
      const rect = el.getBoundingClientRect();
      return {
        x: (clientX - rect.left - tx) / zoom,
        y: (clientY - rect.top - ty) / zoom,
      };
    },
    [tx, ty, zoom]
  );

  const toScreen = useCallback(
    (canvasPos) => ({
      x: canvasPos.x * zoom + tx,
      y: canvasPos.y * zoom + ty,
    }),
    [tx, ty, zoom]
  );

  const handleDragStart = useCallback(
    (which) => (e) => {
      e.stopPropagation();
      e.preventDefault();
      lastPosRef.current = { x: e.clientX, y: e.clientY };
      setDragging(which);
    },
    []
  );

  useEffect(() => {
    if (!dragging) return;

    const nodeRef = dragging === 'source' ? sourceNode : targetNode;

    const handleMouseMove = (e) => {
      lastPosRef.current = { x: e.clientX, y: e.clientY };
      const canvasPos = toCanvas(e.clientX, e.clientY);
      if (!nodeRef) return;
      const side = nearestSide(nodeRef, canvasPos.x, canvasPos.y);
      callbacksRef.current.onSideChange(edgeId, dragging, side);
    };

    const handleMouseUp = () => {
      const { x, y } = lastPosRef.current;
      if (dragging && callbacksRef.current.onSideChangeComplete && x && y) {
        const canvasPos = toCanvas(x, y);
        if (nodeRef) {
          const side = nearestSide(nodeRef, canvasPos.x, canvasPos.y);
          callbacksRef.current.onSideChangeComplete(edgeId, dragging, side);
        }
      }
      setDragging(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, edgeId, sourceNode, targetNode, toCanvas]);

  if (!edge || !sourceNode || !targetNode) return null;

  const sourceSide = edge.sourceHandle || 'bottom';
  const targetSide = edge.targetHandle || 'top';

  const sourceCanvasPos = getHandlePosition(sourceNode, sourceSide);
  const targetCanvasPos = getHandlePosition(targetNode, targetSide);

  const sourceScreen = toScreen(sourceCanvasPos);
  const targetScreen = toScreen(targetCanvasPos);

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 500,
      }}
    >
      <Knob
        screenX={sourceScreen.x}
        screenY={sourceScreen.y}
        color="#3b82f6"
        side={sourceSide}
        onDragStart={handleDragStart('source')}
      />
      <Knob
        screenX={targetScreen.x}
        screenY={targetScreen.y}
        color="#0d9488"
        side={targetSide}
        onDragStart={handleDragStart('target')}
      />
    </div>
  );
}
