const SIDES = ['top', 'bottom', 'left', 'right'];

const NODE_DIMENSIONS = {
  personRF: { w: 112, h: 110 },
  coupleRF: { w: 248, h: 110 },
  businessRF: { w: 160, h: 110 },
  addRF: { w: 80, h: 68 },
};

function getNodeDims(node) {
  if (node.width && node.height) return { w: node.width, h: node.height };
  const dims = NODE_DIMENSIONS[node.type] || NODE_DIMENSIONS.personRF;
  return dims;
}

function getNodeCenter(node) {
  const { w, h } = getNodeDims(node);
  return {
    x: node.position.x + w / 2,
    y: node.position.y + h / 2,
    w,
    h,
  };
}

export function computeAutoSide(sourceNode, targetNode) {
  const s = getNodeCenter(sourceNode);
  const t = getNodeCenter(targetNode);
  const dx = t.x - s.x;
  const dy = t.y - s.y;

  if (Math.abs(dy) > Math.abs(dx)) {
    if (dy > 0) return { source: 'bottom', target: 'top' };
    return { source: 'top', target: 'bottom' };
  }
  if (dx > 0) return { source: 'right', target: 'left' };
  return { source: 'left', target: 'right' };
}

export function nearestSide(node, canvasX, canvasY) {
  const c = getNodeCenter(node);
  const dx = canvasX - c.x;
  const dy = canvasY - c.y;
  if (Math.abs(dy) > Math.abs(dx)) {
    return dy > 0 ? 'bottom' : 'top';
  }
  return dx > 0 ? 'right' : 'left';
}

export function computeAutoEdges(nodes, edges, edgeSidesMap) {
  const nodeMap = {};
  nodes.forEach((n) => {
    nodeMap[n.id] = n;
  });

  return edges.map((edge) => {
    const source = nodeMap[edge.source];
    const target = nodeMap[edge.target];
    if (!source || !target) return edge;

    const override = edgeSidesMap[edge.id];
    const auto = computeAutoSide(source, target);

    const sourceSide = override?.source_side || auto.source;
    const targetSide = override?.target_side || auto.target;

    return {
      ...edge,
      sourceHandle: sourceSide,
      targetHandle: targetSide,
    };
  });
}

export function getHandlePosition(node, side) {
  const { w, h } = getNodeDims(node);
  const { x, y } = node.position;
  switch (side) {
    case 'top':
      return { x: x + w / 2, y };
    case 'bottom':
      return { x: x + w / 2, y: y + h };
    case 'left':
      return { x, y: y + h / 2 };
    case 'right':
      return { x: x + w, y: y + h / 2 };
    default:
      return { x: x + w / 2, y: y + h / 2 };
  }
}

export { SIDES };
