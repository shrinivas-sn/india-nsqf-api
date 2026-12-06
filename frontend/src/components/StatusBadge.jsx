import React from 'react';

export default function StatusBadge({ level }) {
  return (
    <span className="status-pill" style={{ backgroundColor: '#115e59' }}>
      {level || 'NSQF'}
    </span>
  );
}
