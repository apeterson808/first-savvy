import { useState, useEffect, useRef, useCallback } from 'react';
import { useStore } from 'reactflow';
import { getHandlePosition, nearestSide } from './autoRoute';

const KNOB_SIZE = 14;

function Knob({ screenX, screenY, color, onDragStart, side }) {
  return (
    <div
      onMouseDown={onDragStart}
      className="react-flow__edge-side-knob"
      style={{
        position: 'absolute',
        left: screenX - KNOB_SIZE / 2,
        top: screenY - KNOB_SIZE / 2,
        width: KNOB_SIZE,
        height: KNOB_SIZE,
        borderRadius: '50%',
        background: color,
        border: '2px solid white',
        boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
        cursor: 'grab',
        pointerEvents: 'all',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      title={`Drag to change attachment side (currently: ${side})`}
    >
      <div
        style={{
          width: 4,
          height: 4,
          borderRadius: '50%',
          background: 'white',
        }}
      />
    </div>
  );
}

export default function EdgeSideSelector({ edgeId, nodes, edges, onSideChange, onSideChangeComplete }) {
  const transform = useStore((s) => s.transform);
  const [tx, ty, zoom] = transform;
  const [dragging, setDragging] = useState(null);
  const containerRef = useRef(null);

  const edge = edges.find((e) => e.id === edgeId);
  const sourceNode = edge ? nodes.find((n) => n.id === edge.source) : null;
  const targetNode = edge ? nodes.find((n) => n.id === edge.target) : null;

  const getContainerRect = useCallback(() => {
    if (!containerRef.current) {
      const el = document.querySelector('.react-flow');
      containerRef.current = el;
    }
    if (!containerRef.current) return null;
    return containerRef.current.getBoundingClientRect();
  }, []);

  const toScreen = useCallback(
    (canvasPos) => ({
      x: canvasPos.x * zoom + tx,
      y: canvasPos.y * zoom + ty,
    }),
    [tx, ty, zoom]
  );

  const toCanvas = useCallback(
    (clientX, clientY) => {
      const rect = getContainerRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - tx) / zoom,
        y: (clientY - rect.top - ty) / zoom,
      };
    },
    [tx, ty, zoom, getContainerRect]
  );

  const handleDragStart = useCallback(
    (which) => (e) => {
      e.stopPropagation();
      e.preventDefault();
      setDragging(which);
    },
    []
  );

  useEffect(() => {
    if (!dragging) return;

    let lastClientX = 0;
    let lastClientY = 0;
    const handleMouseMove = (e) => {
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      const canvasPos = toCanvas(e.clientX, e.clientY);
      const node = dragging === 'source' ? sourceNode : targetNode;
      if (!node) return;
      const side = nearestSide(node, canvasPos.x, canvasPos.y);
      onSideChange(edgeId, dragging, side);
    };

    const handleMouseUp = () => {
      if (dragging && onSideChangeComplete) {
        const node = dragging === 'source' ? sourceNode : targetNode;
        const canvasPos = toCanvas(lastClientX, lastClientY);
        if (node) {
          const side = nearestSide(node, canvasPos.x, canvasPos.y);
          onSideChangeComplete(edgeId, dragging, side);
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
  }, [dragging, edgeId, sourceNode, targetNode, toCanvas, onSideChange, onSideChangeComplete]);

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
