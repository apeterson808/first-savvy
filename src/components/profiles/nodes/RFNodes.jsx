import { memo } from 'react';
import { Handle, Position } from 'reactflow';
import PersonNode from './PersonNode';
import CoupleNode from './CoupleNode';
import BusinessNode from './BusinessNode';
import AddNode from './AddNode';

const handleStyle = {
  opacity: 0,
  width: 1,
  height: 1,
  border: 'none',
  background: 'transparent',
  pointerEvents: 'all',
};

function Handles() {
  return (
    <>
      <Handle type="source" position={Position.Top} id="top" style={handleStyle} isConnectable={false} />
      <Handle type="target" position={Position.Top} id="top" style={handleStyle} isConnectable={false} />
      <Handle type="source" position={Position.Bottom} id="bottom" style={handleStyle} isConnectable={false} />
      <Handle type="target" position={Position.Bottom} id="bottom" style={handleStyle} isConnectable={false} />
      <Handle type="source" position={Position.Left} id="left" style={handleStyle} isConnectable={false} />
      <Handle type="target" position={Position.Left} id="left" style={handleStyle} isConnectable={false} />
      <Handle type="source" position={Position.Right} id="right" style={handleStyle} isConnectable={false} />
      <Handle type="target" position={Position.Right} id="right" style={handleStyle} isConnectable={false} />
    </>
  );
}

function PersonNodeRF({ data }) {
  return (
    <div className="react-flow-node-inner">
      <Handles />
      <PersonNode
        node={data.nodeData}
        isActive={data.isActive}
        isSelf={data.isSelf}
        isLocked={data.isLocked}
        isSeparated={data.isSeparated}
        isPendingInvitation={data.isPendingInvitation}
        onClick={data.onClick}
      />
    </div>
  );
}

function CoupleNodeRF({ data }) {
  return (
    <div className="react-flow-node-inner">
      <Handles />
      <CoupleNode
        selfProfile={data.self}
        spouseProfile={data.spouse}
        spouseIsPending={data.spouseIsPending}
        householdName={data.householdName}
        isActive={data.isActive}
        onClick={data.onClick}
      />
    </div>
  );
}

function BusinessNodeRF({ data }) {
  return (
    <div className="react-flow-node-inner">
      <Handles />
      <BusinessNode
        node={data.nodeData}
        canManage={data.canManage}
        onClick={data.onClick}
        onDelete={data.onDelete}
      />
    </div>
  );
}

function AddNodeRF({ data }) {
  return (
    <div className="react-flow-node-inner">
      <Handles />
      <AddNode shape="canvas" label={data.label} onClick={data.onClick} />
    </div>
  );
}

export const nodeTypes = {
  personRF: memo(PersonNodeRF),
  coupleRF: memo(CoupleNodeRF),
  businessRF: memo(BusinessNodeRF),
  addRF: memo(AddNodeRF),
};
