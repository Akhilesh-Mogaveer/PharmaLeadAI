import React from 'react';

/**
 * Shared chart styling for Recharts so every visualisation in PharmaLead AI
 * uses the same axis, grid, tooltip and series colours.
 * Mid-tone neutrals are chosen so axes stay legible in both light and dark themes.
 */
export const chartColors = {
  navy: '#2F4A80',
  teal: '#0D9488',
  tealSoft: '#5EC4BA',
  indigo: '#635BFF',
  amber: '#E9A23B',
  rose: '#DC5B62',
  green: '#16A37A',
  slate: '#94A3B8',
};

export const axisTick = { fontSize: 11, fill: '#8391A7' };
export const gridStroke = 'rgba(131, 145, 167, 0.22)';

export const axisProps = {
  tick: axisTick,
  axisLine: false,
  tickLine: false,
} as const;

interface TooltipPayloadItem {
  name?: string | number;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
}

/** Token-styled tooltip; pass `format` to control value display. */
export const ChartTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  format?: (v: number | string, name?: string | number) => string;
}> = ({ active, payload, label, format }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="popover px-3 py-2 text-[12px] min-w-[140px]">
      {label !== undefined && label !== '' && <p className="font-medium text-ink mb-1">{label}</p>}
      <ul className="space-y-0.5">
        {payload.map((p, i) => (
          <li key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink-secondary">
              <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: p.color }} aria-hidden />
              {p.name}
            </span>
            <span className="font-semibold tabular-nums text-ink">
              {format && p.value !== undefined ? format(p.value, p.name) : p.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const LegendDot: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <span className="inline-flex items-center gap-1.5 text-meta text-ink-secondary">
    <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: color }} aria-hidden />
    {label}
  </span>
);
