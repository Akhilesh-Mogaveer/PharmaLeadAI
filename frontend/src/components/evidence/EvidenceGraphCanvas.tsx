import React, { useRef, useState, useCallback } from 'react';
import { tx } from '@/i18n';
import {
  EvidenceEdge,
  EvidenceFilterState,
  EvidenceNode,
} from '@/types/evidenceGraph';
import { categoryMeta } from './EvidenceCategoryBadge';
import { ZoomIn, ZoomOut, RotateCcw, Maximize2, Sparkles, Move } from 'lucide-react';

interface EvidenceGraphCanvasProps {
  nodes: EvidenceNode[];
  edges: EvidenceEdge[];
  selectedNodeId: string | null;
  onSelectNode: (node: EvidenceNode) => void;
  filters: EvidenceFilterState;
}

export const EvidenceGraphCanvas: React.FC<EvidenceGraphCanvasProps> = ({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  filters,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Filter check
  const isNodeVisible = (node: EvidenceNode) => {
    // 1. Entity Type filter
    if (filters.selectedEntityTypes?.length > 0 && !filters.selectedEntityTypes.includes(node.entityType)) {
      return false;
    }
    // 2. Verification Status filter
    if (filters.selectedVerificationStatuses?.length > 0 && !filters.selectedVerificationStatuses.includes(node.verificationStatus)) {
      return false;
    }
    // 3. Category filter
    if (filters.selectedCategories.length > 0 && !filters.selectedCategories.includes(node.category)) {
      return false;
    }
    // 4. Min confidence filter
    if (filters.minConfidence !== 'All' && node.confidence !== filters.minConfidence) {
      return false;
    }
    // 5. Keyword search filter
    if (filters.searchQuery.trim()) {
      const q = filters.searchQuery.toLowerCase();
      const match =
        node.label.toLowerCase().includes(q) ||
        node.subtitle.toLowerCase().includes(q) ||
        node.source.toLowerCase().includes(q) ||
        node.details.toLowerCase().includes(q) ||
        node.entityType.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  };

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // Pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    // Only pan on background or svg surface, not when clicking node
    if ((e.target as HTMLElement).closest('.node-element')) return;
    setIsPanning(true);
    setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPan({
      x: e.clientX - startPan.x,
      y: e.clientY - startPan.y,
    });
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  // Wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((z) => Math.min(2.0, Math.max(0.5, Number((z + delta).toFixed(2)))));
  };

  // Fit to screen / bounds
  const handleFitGraph = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const visibleCount = nodes.filter(isNodeVisible).length;

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
      className={`relative w-full h-[580px] bg-slate-900 border border-slate-800 rounded-xl overflow-hidden select-none shadow-inner flex flex-col justify-between ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Top Floating Controls */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <div className="px-3 py-1.5 rounded-lg bg-navy-950/85 backdrop-blur border border-slate-700/80 text-xs text-slate-300 flex items-center gap-2 shadow-lg">
          <Sparkles className="w-3.5 h-3.5 text-teal-400" />
          <span className="font-semibold text-white">{tx('auto.gzp8hg')}</span>
          <span className="text-[11px] text-slate-400">
            {tx('auto.1gx40vf', { v0: visibleCount, v1: nodes.length })}
          </span>
        </div>
      </div>

      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 bg-navy-950/85 backdrop-blur border border-slate-700/80 rounded-lg p-1 shadow-lg">
        <button
          onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
          title={tx('auto.19epojd')}
          aria-label={tx('auto.19epojd')}
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
          title={tx('auto.9oltwa')}
          aria-label={tx('auto.9oltwa')}
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={handleFitGraph}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
          title={tx('auto.1tu1uf5')}
          aria-label={tx('auto.1tu1uf5')}
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          onClick={handleFitGraph}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
          title={tx('auto.y4laq6')}
          aria-label={tx('auto.y4laq6')}
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Main SVG Graph Surface */}
      <svg
        viewBox="0 0 1000 650"
        className="w-full h-full"
      >
        <defs>
          {/* Subtle Grid Pattern */}
          <pattern id="evidence-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1E293B" strokeWidth="0.8" opacity="0.4" />
          </pattern>

          {/* Central Pulse Gradient */}
          <radialGradient id="center-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0D9488" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0D9488" stopOpacity="0" />
          </radialGradient>

          {/* Directed Marker */}
          <marker
            id="evidence-arrow"
            viewBox="0 0 10 10"
            refX="22"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
          </marker>
          <marker
            id="evidence-arrow-active"
            viewBox="0 0 10 10"
            refX="22"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#14B8A6" />
          </marker>
        </defs>

        {/* Background Grid */}
        <rect width="1000" height="650" fill="url(#evidence-grid)" />

        {/* Group with interactive Pan & Zoom transformation */}
        <g
          transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}
          style={{ transformOrigin: '500px 300px', transition: isPanning ? 'none' : 'transform 0.15s ease-out' }}
        >
          {/* Center Institution Background Glow */}
          <circle cx="500" cy="280" r="160" fill="url(#center-glow)" />

          {/* Edges Layer */}
          <g className="edges-layer">
            {edges.map((edge) => {
              const src = nodeMap.get(edge.source);
              const tgt = nodeMap.get(edge.target);
              if (!src || !tgt) return null;

              const isHighlighted =
                selectedNodeId === edge.source ||
                selectedNodeId === edge.target ||
                hoveredNodeId === edge.source ||
                hoveredNodeId === edge.target;

              const isEdgeDimmed = !isNodeVisible(src) || !isNodeVisible(tgt);

              // Midpoint for label
              const midX = (src.x + tgt.x) / 2;
              const midY = (src.y + tgt.y) / 2;

              return (
                <g key={edge.id} opacity={isEdgeDimmed ? 0.12 : isHighlighted ? 1 : 0.65}>
                  <line
                    x1={src.x}
                    y1={src.y}
                    x2={tgt.x}
                    y2={tgt.y}
                    stroke={isHighlighted ? '#14B8A6' : edge.evidenceType === 'inferred' ? '#818CF8' : '#334155'}
                    strokeWidth={isHighlighted ? 2.5 : Math.max(1.2, edge.strength / 4)}
                    strokeDasharray={edge.evidenceType === 'inferred' ? '4 4' : undefined}
                    markerEnd={isHighlighted ? 'url(#evidence-arrow-active)' : 'url(#evidence-arrow)'}
                    className="transition-all duration-200"
                  />

                  {/* Dynamic relation badge on link */}
                  {isHighlighted && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x="-70"
                        y="-11"
                        width="140"
                        height="20"
                        rx="4"
                        fill="#0B132B"
                        stroke="#14B8A6"
                        strokeWidth="0.8"
                      />
                      <text
                        textAnchor="middle"
                        y="3"
                        fill="#5EEAD4"
                        fontSize="9"
                        fontFamily="monospace"
                        fontWeight="600"
                      >
                        {edge.relation}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Nodes Layer */}
          <g className="nodes-layer">
            {nodes.map((node) => {
              const isCenter = node.category === 'institution';
              const isSelected = selectedNodeId === node.id;
              const isHovered = hoveredNodeId === node.id;
              const isVisible = isNodeVisible(node);
              const meta = categoryMeta[node.category] || categoryMeta.institution;

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectNode(node);
                  }}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  className="node-element cursor-pointer transition-all duration-200"
                  opacity={isVisible ? 1 : 0.18}
                >
                  {/* Selection Halo */}
                  {isSelected && (
                    <circle
                      r={isCenter ? 54 : 44}
                      fill="none"
                      stroke="#14B8A6"
                      strokeWidth="3"
                      strokeDasharray="4 3"
                      className="animate-spin"
                      style={{ animationDuration: '10s' }}
                    />
                  )}

                  {/* Hover Glow */}
                  {isHovered && !isSelected && (
                    <circle r={isCenter ? 50 : 40} fill="#14B8A6" fillOpacity="0.25" />
                  )}

                  {/* Core Node Circle */}
                  <circle
                    r={isCenter ? 44 : 34}
                    fill={isCenter ? '#0F766E' : isSelected ? '#1E293B' : '#0B132B'}
                    stroke={isSelected ? '#14B8A6' : isCenter ? '#2DD4BF' : '#475569'}
                    strokeWidth={isCenter ? 2.5 : isSelected ? 2 : 1.5}
                    filter="drop-shadow(0 4px 6px rgba(0,0,0,0.4))"
                  />

                  {/* Inner Category Badge Fill */}
                  <circle
                    r={isCenter ? 36 : 26}
                    fill={isCenter ? '#115E59' : '#1E293B'}
                    stroke={isCenter ? '#5EEAD4' : '#334155'}
                    strokeWidth="1"
                  />

                  {/* Weight Indicator Pill (Top Right) */}
                  <g transform="translate(18, -26)">
                    <rect
                      x="0"
                      y="0"
                      width="28"
                      height="16"
                      rx="8"
                      fill="#14B8A6"
                      stroke="#0F766E"
                      strokeWidth="0.8"
                    />
                    <text
                      x="14"
                      y="11"
                      textAnchor="middle"
                      fill="#042F2E"
                      fontSize="9"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      +{node.weight}
                    </text>
                  </g>

                  {/* Verification Status Dot */}
                  <circle
                    cx="-22"
                    cy="-22"
                    r="5"
                    fill={
                      node.verificationStatus === 'Verified'
                        ? '#10B981'
                        : node.verificationStatus === 'Corroborated'
                        ? '#3B82F6'
                        : '#F59E0B'
                    }
                    stroke="#0B132B"
                    strokeWidth="1.5"
                  />

                  {/* Node Center Label */}
                  <text
                    textAnchor="middle"
                    y={isCenter ? 4 : 3}
                    fill="#FFFFFF"
                    fontSize={isCenter ? '11' : '10'}
                    fontWeight="700"
                    fontFamily="sans-serif"
                  >
                    {node.label.length > 16 ? `${node.label.slice(0, 15)}…` : node.label}
                  </text>

                  {/* Subtitle / Entity Type Badge Below Node */}
                  <g transform="translate(0, 48)">
                    <rect
                      x="-75"
                      y="-8"
                      width="150"
                      height="18"
                      rx="4"
                      fill="#020617"
                      fillOpacity="0.85"
                      stroke="#1E293B"
                      strokeWidth="0.8"
                    />
                    <text
                      textAnchor="middle"
                      y="5"
                      fill="#94A3B8"
                      fontSize="9"
                      fontWeight="500"
                    >
                      {node.entityType} • {meta.label}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Bottom Graph Legend & Controls Guide */}
      <div className="p-3 bg-navy-950/90 border-t border-slate-800 text-xs flex flex-wrap items-center justify-between gap-3 text-slate-400">
        <div className="flex items-center gap-4 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> {tx('auto.1jnn2zp')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500" /> {tx('auto.16keq6f')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" /> {tx('auto.q5xia5')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="px-1 py-0.5 rounded bg-teal-500/20 text-teal-300 font-mono text-[9px] font-bold">{tx('auto.ijdy6f')}</span> {tx('auto.16i5exl')}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <Move className="w-3.5 h-3.5 text-teal-500" />
          <span>{tx('auto.1swtx2e')}</span>
        </div>
      </div>
    </div>
  );
};
