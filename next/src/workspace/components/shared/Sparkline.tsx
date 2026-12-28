import { useId } from "react";
import { cn } from "../../lib/format";

interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
  strokeWidth?: number;
  className?: string;
  showArea?: boolean;
}

interface Point {
  x: number;
  y: number;
}

function toPoints(values: number[], width: number, height: number): Point[] {
  const pad = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  return values.map((value, index) => ({
    x: pad + (values.length === 1 ? innerW / 2 : (index / (values.length - 1)) * innerW),
    y: height - pad - ((value - min) / span) * innerH,
  }));
}

function smoothLine(points: Point[]): string {
  return points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    const previous = points[index - 1];
    const beforePrevious = points[index - 2] ?? previous;
    const next = points[index + 1] ?? point;
    const cp1x = previous.x + (point.x - beforePrevious.x) / 6;
    const cp1y = previous.y + (point.y - beforePrevious.y) / 6;
    const cp2x = point.x - (next.x - previous.x) / 6;
    const cp2y = point.y - (next.y - previous.y) / 6;
    return `${path} C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  }, "");
}

/** Lightweight trend line with a soft falloff fill. Purely decorative next to numeric labels. */
export function Sparkline({ values, width = 104, height = 36, strokeWidth = 1.75, className, showArea = true }: SparklineProps) {
  const gradientId = useId().replace(/:/g, "");
  if (values.length < 2) return null;
  const points = toPoints(values, width, height);
  const line = smoothLine(points);
  const first = points[0];
  const last = points[points.length - 1];
  const area = `${line} L ${last.x.toFixed(2)} ${height} L ${first.x.toFixed(2)} ${height} Z`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={cn("shrink-0 overflow-visible", className)} aria-hidden="true" focusable="false">
      {showArea && (
        <>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${gradientId})`} />
        </>
      )}
      <path d={line} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r={strokeWidth + 0.8} fill="currentColor" />
      <circle cx={last.x} cy={last.y} r={strokeWidth + 3.2} fill="currentColor" opacity="0.18" />
    </svg>
  );
}
