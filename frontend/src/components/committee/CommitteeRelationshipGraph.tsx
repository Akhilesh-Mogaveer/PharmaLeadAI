import React, { useState, useRef, useMemo } from 'react';
import { tx } from '@/i18n';
import {
  Stakeholder,
  StakeholderRelationship,
  StakeholderRole,
} from '@/types/buyingCommittee';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Crown,
  Flame,
  FlaskConical,
  Cpu,
  ShoppingBag,
  Coins,
  HelpCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface CommitteeRelationshipGraphProps {
  stakeholders: Stakeholder[];
  relationships: StakeholderRelationship[];
  selectedStakeholderId: string | null;
  onSelectStakeholder: (id: string) => void;
}

interface NodePosition {
  id: string;
  x: number;
  y: number;
  stakeholder: Stakeholder;
}

const ROLE_COLORS: Record<StakeholderRole, { bg: string; border: string; text: string; fill: string }> = {
  'Decision maker': {
    bg: 'bg-purple-50 dark:bg-purple-950/70',
    border: '#9333EA',
    text: 'text-purple-700 dark:text-purple-300',
    fill: '#9333EA',
  },
  'Internal champion': {
    bg: 'bg-rose-50 dark:bg-rose-950/70',
    border: '#E11D48',
    text: 'text-rose-700 dark:text-rose-300',
    fill: '#E11D48',
  },
  'Clinical/lab evaluator': {
    bg: 'bg-teal-50 dark:bg-teal-950/70',
    border: '#0D9488',
    text: 'text-teal-700 dark:text-teal-300',
    fill: '#0D9488',
  },
  'Technical evaluator': {
    bg: 'bg-cyan-50 dark:bg-cyan-950/70',
    border: '#0891B2',
    text: 'text-cyan-700 dark:text-cyan-300',
    fill: '#0891B2',
  },
  'Procurement': {
    bg: 'bg-blue-50 dark:bg-blue-950/70',
    border: '#2563EB',
    text: 'text-blue-700 dark:text-blue-300',
    fill: '#2563EB',
  },
  'Finance': {
    bg: 'bg-emerald-50 dark:bg-emerald-950/70',
    border: '#059669',
    text: 'text-emerald-700 dark:text-emerald-300',
    fill: '#059669',
  },
  'Other': {
    bg: 'bg-slate-50 dark:bg-slate-900',
    border: '#64748B',
    text: 'text-slate-700 dark:text-slate-300',
    fill: '#64748B',
  },
};

export const CommitteeRelationshipGraph: React.FC<CommitteeRelationshipGraphProps> = ({
  stakeholders,
  relationships,
  selectedStakeholderId,
  onSelectStakeholder,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Compute 2D node layout positions based on role tiers
  const nodePositions = useMemo(() => {
    const map = new Map<string, NodePosition>();
    const width = 840;
    const height = 480;

    // Group into tiers:
    // Top Tier: Decision Maker
    // Middle Tier: Internal Champion, Clinical Evaluator, Technical Evaluator
    // Bottom / Peripheral: Procurement, Finance, Other
    const topTier = stakeholders.filter((s) => s.role === 'Decision maker');
    const midTier = stakeholders.filter(
      (s) => s.role === 'Internal champion' || s.role === 'Clinical/lab evaluator' || s.role === 'Technical evaluator'
    );
    const bottomTier = stakeholders.filter(
      (s) => s.role === 'Procurement' || s.role === 'Finance' || s.role === 'Other'
    );

    // Place Top Tier
    topTier.forEach((s, idx) => {
      const step = width / (topTier.length + 1);
      map.set(s.id, {
        id: s.id,
        x: step * (idx + 1),
        y: 80,
        stakeholder: s,
      });
    });

    // Place Mid Tier
    midTier.forEach((s, idx) => {
      const step = width / (midTier.length + 1);
      map.set(s.id, {
        id: s.id,
        x: step * (idx + 1),
        y: 240,
        stakeholder: s,
      });
    });

    // Place Bottom Tier
    bottomTier.forEach((s, idx) => {
      const step = width / (bottomTier.length + 1);
      map.set(s.id, {
        id: s.id,
        x: step * (idx + 1),
        y: 400,
        stakeholder: s,
      });
    });

    return map;
  }, [stakeholders]);

  // Pan interaction
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 overflow-hidden shadow-inner select-none h-[500px]">
      {/* Canvas Controls Toolbar */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 p-1 rounded-lg bg-slate-800/90 backdrop-blur border border-slate-700 text-slate-300 text-xs shadow-md">
        <button
          onClick={() => setZoom((z) => Math.min(z + 0.15, 2))}
          className="p-1.5 hover:bg-slate-700 rounded transition-colors"
          title={tx('auto.19epojd')}
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => setZoom((z) => Math.max(z - 0.15, 0.5))}
          className="p-1.5 hover:bg-slate-700 rounded transition-colors"
          title={tx('auto.9oltwa')}
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <div className="w-[1px] h-4 bg-slate-700 my-auto" />
        <button
          onClick={handleResetZoom}
          className="p-1.5 hover:bg-slate-700 rounded transition-colors flex items-center gap-1"
          title={tx('auto.y3txs8')}
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span className="text-[11px] font-mono">{Math.round(zoom * 100)}%</span>
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-10 hidden sm:flex items-center gap-3 p-2 rounded-lg bg-slate-800/90 backdrop-blur border border-slate-700 text-[11px] text-slate-300 shadow-md">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-0.5 bg-teal-400" />
          <span>{tx('auto.atwbqp')}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-0.5 bg-blue-400 border-t border-dashed" />
          <span>{tx('auto.1ff3vip')}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-0.5 bg-rose-500" />
          <span>{tx('auto.c7dfhj')}</span>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="w-full h-full cursor-grab active:cursor-grabbing flex items-center justify-center overflow-hidden"
      >
        <svg
          viewBox="0 0 860 500"
          className="w-full h-full"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isDragging ? 'none' : 'transform 0.1s ease-out',
          }}
        >
          <defs>
            <marker
              id="arrow-teal"
              viewBox="0 0 10 10"
              refX="18"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#14B8A6" />
            </marker>
            <marker
              id="arrow-blue"
              viewBox="0 0 10 10"
              refX="18"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#3B82F6" />
            </marker>
            <marker
              id="arrow-rose"
              viewBox="0 0 10 10"
              refX="18"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#F43F5E" />
            </marker>
            <marker
              id="arrow-slate"
              viewBox="0 0 10 10"
              refX="18"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#94A3B8" />
            </marker>
          </defs>

          {/* Grid Background Pattern */}
          <pattern id="grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1E293B" strokeWidth="1" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#grid-pattern)" />

          {/* Relationship Connection Lines */}
          {relationships.map((rel) => {
            const source = nodePositions.get(rel.fromStakeholderId);
            const target = nodePositions.get(rel.toStakeholderId);
            if (!source || !target) return null;

            const isSelected =
              source.id === selectedStakeholderId || target.id === selectedStakeholderId;

            let strokeColor = '#64748B';
            let markerId = 'arrow-slate';
            let strokeDash = undefined;

            if (rel.type === 'Influences') {
              strokeColor = '#14B8A6';
              markerId = 'arrow-teal';
            } else if (rel.type === 'Reports To') {
              strokeColor = '#3B82F6';
              markerId = 'arrow-blue';
              strokeDash = '4 4';
            } else if (rel.type === 'Blocks / Counterweighs') {
              strokeColor = '#F43F5E';
              markerId = 'arrow-rose';
            }

            const midX = (source.x + target.x) / 2;
            const midY = (source.y + target.y) / 2;

            return (
              <g key={rel.id} className="transition-opacity duration-200">
                <line
                  x1={source.x}
                  y1={source.y}
                  x2={target.x}
                  y2={target.y}
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  strokeDasharray={strokeDash}
                  strokeOpacity={selectedStakeholderId ? (isSelected ? 1 : 0.25) : 0.75}
                  markerEnd={`url(#${markerId})`}
                />
                {/* Edge Label Pill */}
                <g transform={`translate(${midX}, ${midY})`}>
                  <rect
                    x="-45"
                    y="-9"
                    width="90"
                    height="18"
                    rx="9"
                    fill="#0F172A"
                    stroke={strokeColor}
                    strokeWidth="1"
                    opacity={selectedStakeholderId ? (isSelected ? 1 : 0.3) : 0.85}
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="9"
                    fontFamily="monospace"
                    className="pointer-events-none"
                  >
                    {rel.type}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Stakeholder Nodes */}
          {Array.from(nodePositions.values()).map((pos) => {
            const isSelected = pos.id === selectedStakeholderId;
            const style = ROLE_COLORS[pos.stakeholder.role] || ROLE_COLORS.Other;
            const isVerified = pos.stakeholder.verificationStatus === 'Verified';

            return (
              <g
                key={pos.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectStakeholder(pos.id);
                }}
                className="cursor-pointer transition-transform duration-150 hover:scale-105"
              >
                {/* Pulse Aura for Selected Node */}
                {isSelected && (
                  <circle
                    r="48"
                    fill="none"
                    stroke={style.border}
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    className="animate-spin-slow opacity-80"
                  />
                )}

                {/* Node Outer Circle */}
                <circle
                  r="38"
                  fill="#0B1329"
                  stroke={isSelected ? '#38BDF8' : style.border}
                  strokeWidth={isSelected ? 3 : 2}
                  filter="drop-shadow(0 4px 6px rgba(0,0,0,0.4))"
                />

                {/* Avatar Icon / Role Glyph */}
                <circle r="22" fill={style.fill} opacity="0.2" />
                <text
                  textAnchor="middle"
                  y="5"
                  fill="#F8FAFC"
                  fontSize="13"
                  fontWeight="bold"
                  className="pointer-events-none"
                >
                  {pos.stakeholder.confirmed.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </text>

                {/* Verification Status Micro-badge */}
                <g transform="translate(18, -20)">
                  <circle
                    r="9"
                    fill={isVerified ? '#059669' : '#D97706'}
                    stroke="#0B1329"
                    strokeWidth="1.5"
                  />
                  <text
                    textAnchor="middle"
                    y="3"
                    fill="#FFFFFF"
                    fontSize="8"
                    fontWeight="bold"
                    className="pointer-events-none"
                  >
                    {isVerified ? '✓' : '?'}
                  </text>
                </g>

                {/* Node Name & Designation Card Label */}
                <g transform="translate(0, 52)">
                  <rect
                    x="-75"
                    y="-10"
                    width="150"
                    height="32"
                    rx="6"
                    fill="#0F172A"
                    stroke={isSelected ? '#38BDF8' : '#334155'}
                    strokeWidth={isSelected ? 1.5 : 1}
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="11"
                    fontWeight="bold"
                    className="pointer-events-none"
                  >
                    {pos.stakeholder.confirmed.name}
                  </text>
                  <text
                    x="0"
                    y="16"
                    textAnchor="middle"
                    fill={style.border}
                    fontSize="9"
                    fontFamily="monospace"
                    className="pointer-events-none"
                  >
                    {pos.stakeholder.role}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
