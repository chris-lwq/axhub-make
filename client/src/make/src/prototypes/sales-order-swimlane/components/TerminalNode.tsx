/**
 * 开始/结束节点组件 - 绿色圆角矩形
 */
import React from 'react';

interface TerminalNodeProps {
  label: string;
  nodeRef?: React.RefObject<HTMLDivElement | null>;
  variant?: 'start' | 'end';
}

export default function TerminalNode({ label, nodeRef, variant = 'start' }: TerminalNodeProps) {
  return (
    <div ref={nodeRef} className={`flow-node terminal-node ${variant}`}>
      {label}
    </div>
  );
}
