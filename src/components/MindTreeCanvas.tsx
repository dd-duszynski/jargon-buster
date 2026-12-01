import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface MindTreeEntry {
  id: string;
  displayTerm: string;
  domain: string;
}

export interface MindTreeCanvasProps {
  entries: MindTreeEntry[];
  isSample?: boolean;
  className?: string;
}

interface DomainNode {
  domain: string;
  x: number;
  y: number;
  angle: number;
  leaves: {
    entry: MindTreeEntry;
    x: number;
    y: number;
  }[];
}

const SVG_WIDTH = 800;
const SVG_HEIGHT = 600;
const CENTER_X = SVG_WIDTH / 2;
const CENTER_Y = SVG_HEIGHT / 2;
const DOMAIN_RADIUS = 148;
const LEAF_RADIUS = 108;

function buildMindTreeLayout(entries: MindTreeEntry[]): DomainNode[] {
  const grouped = new Map<string, MindTreeEntry[]>();

  for (const entry of entries) {
    const domain = entry.domain.trim() || "Ogólne";
    const list = grouped.get(domain);
    if (list) {
      list.push(entry);
    } else {
      grouped.set(domain, [entry]);
    }
  }

  const domains = Array.from(grouped.entries());
  const domainCount = domains.length;
  if (domainCount === 0) {
    return [];
  }

  return domains.map(([domain, domainEntries], domainIdx) => {
    const angle = (domainIdx / domainCount) * Math.PI * 2 - Math.PI / 2;
    const dx = CENTER_X + Math.cos(angle) * DOMAIN_RADIUS;
    const dy = CENTER_Y + Math.sin(angle) * DOMAIN_RADIUS;

    const leafCount = domainEntries.length;
    const spread = Math.min(Math.PI * 0.65, Math.max(0.45, leafCount * 0.34));
    const leaves = domainEntries.map((entry, leafIdx) => {
      const offset = leafCount === 1 ? 0 : (leafIdx / (leafCount - 1) - 0.5) * spread;
      const leafAngle = angle + offset;
      return {
        entry,
        x: dx + Math.cos(leafAngle) * LEAF_RADIUS,
        y: dy + Math.sin(leafAngle) * LEAF_RADIUS,
      };
    });

    return {
      domain,
      x: dx,
      y: dy,
      angle,
      leaves,
    };
  });
}

function buildCurvedPath(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = mx - dy * 0.14;
  const cy = my + dx * 0.14;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function MindTreeCanvas({ entries, isSample = false, className }: MindTreeCanvasProps) {
  const domainNodes = useMemo(() => buildMindTreeLayout(entries), [entries]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<MindTreeEntry | null>(() => entries[0] ?? null);

  return (
    <div
      className={cn(
        "border-border bg-card/80 relative overflow-hidden rounded-3xl border p-4 shadow-2xl backdrop-blur-xl sm:p-6",
        className,
      )}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
          <span className="bg-primary inline-block h-2 w-2 rounded-full shadow-sm" />
          <span>Interaktywne drzewo pojęć</span>
        </div>
        {isSample && (
          <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs font-medium">
            Przykładowe drzewo myśli — zaloguj się, aby zobaczyć własne
          </Badge>
        )}
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Wizualizacja drzewa myśli Jargon Buster"
        >
          <defs>
            <radialGradient id="mindtree-hub-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--background)" stopOpacity={0} />
            </radialGradient>
            <filter id="mindtree-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <circle cx={CENTER_X} cy={CENTER_Y} r={110} fill="url(#mindtree-hub-glow)" />

          {/* Branch paths from hub to domains and domains to leaves */}
          {domainNodes.map((domainNode) => (
            <g key={`paths-${domainNode.domain}`}>
              <path
                d={buildCurvedPath(CENTER_X, CENTER_Y, domainNode.x, domainNode.y)}
                fill="none"
                stroke="var(--primary)"
                strokeOpacity={0.45}
                strokeWidth={2}
                filter="url(#mindtree-glow)"
              />
              {domainNode.leaves.map(({ entry, x, y }) => {
                const isActive = hoveredId === entry.id || selectedEntry?.id === entry.id;
                return (
                  <path
                    key={`leaf-path-${entry.id}`}
                    d={buildCurvedPath(domainNode.x, domainNode.y, x, y)}
                    fill="none"
                    stroke={isActive ? "var(--primary)" : "var(--muted-foreground)"}
                    strokeOpacity={isActive ? 0.9 : 0.35}
                    strokeWidth={isActive ? 2.25 : 1.25}
                    className="transition-all duration-200"
                  />
                );
              })}
            </g>
          ))}

          {/* Domain branch nodes */}
          {domainNodes.map((domainNode) => (
            <g key={`domain-${domainNode.domain}`} transform={`translate(${domainNode.x}, ${domainNode.y})`}>
              <rect
                x={-68}
                y={-18}
                width={136}
                height={36}
                rx={18}
                fill="var(--secondary)"
                fillOpacity={0.9}
                stroke="var(--primary)"
                strokeOpacity={0.55}
                strokeWidth={1.25}
              />
              <text x={0} y={4} textAnchor="middle" fill="var(--secondary-foreground)" fontSize={11} fontWeight={600}>
                {domainNode.domain.length > 19 ? `${domainNode.domain.slice(0, 18)}…` : domainNode.domain}
              </text>
            </g>
          ))}

          {/* Leaf concept nodes */}
          {domainNodes.flatMap((domainNode) =>
            domainNode.leaves.map(({ entry, x, y }) => {
              const isSelected = selectedEntry?.id === entry.id;
              const isHovered = hoveredId === entry.id;
              const isHighlighted = isSelected || isHovered;

              return (
                <g
                  key={`leaf-${entry.id}`}
                  transform={`translate(${x}, ${y})`}
                  onMouseEnter={() => {
                    setHoveredId(entry.id);
                  }}
                  onMouseLeave={() => {
                    setHoveredId(null);
                  }}
                  onClick={() => {
                    setSelectedEntry(entry);
                  }}
                  className="group cursor-pointer focus-visible:outline-none"
                  role="button"
                  tabIndex={0}
                  aria-label={`Pojęcie ${entry.displayTerm} w dziedzinie ${entry.domain}`}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedEntry(entry);
                    }
                  }}
                >
                  <rect
                    x={-54}
                    y={-15}
                    width={108}
                    height={30}
                    rx={15}
                    fill={isHighlighted ? "var(--accent)" : "var(--card)"}
                    fillOpacity={0.92}
                    stroke={isHighlighted ? "var(--primary)" : "var(--border)"}
                    strokeWidth={isHighlighted ? 1.75 : 1}
                    className="transition-all duration-200 group-focus-visible:stroke-[var(--ring)] group-focus-visible:stroke-2"
                  />
                  <text
                    x={0}
                    y={4}
                    textAnchor="middle"
                    fill={isHighlighted ? "var(--accent-foreground)" : "var(--muted-foreground)"}
                    fontSize={11}
                    fontWeight={isHighlighted ? 600 : 500}
                  >
                    {entry.displayTerm.length > 15 ? `${entry.displayTerm.slice(0, 14)}…` : entry.displayTerm}
                  </text>
                </g>
              );
            }),
          )}

          {/* Central hub node */}
          <g transform={`translate(${CENTER_X}, ${CENTER_Y})`}>
            <circle
              r={54}
              fill="var(--card)"
              fillOpacity={0.95}
              stroke="var(--primary)"
              strokeOpacity={0.85}
              strokeWidth={2}
              filter="url(#mindtree-glow)"
            />
            <text x={0} y={-5} textAnchor="middle" fill="var(--foreground)" fontSize={13} fontWeight={700}>
              Jargon Buster
            </text>
            <text x={0} y={13} textAnchor="middle" fill="var(--muted-foreground)" fontSize={10} fontWeight={500}>
              Twój Graf Wiedzy
            </text>
          </g>
        </svg>
      </div>

      {/* Selected concept detail pill */}
      {selectedEntry && (
        <div className="border-border bg-muted/40 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-foreground font-semibold">{selectedEntry.displayTerm}</span>
            <Badge variant="secondary" className="rounded-full text-xs">
              {selectedEntry.domain}
            </Badge>
          </div>
          <Button asChild size="sm">
            <a href={`/dashboard?term=${encodeURIComponent(selectedEntry.displayTerm)}`}>
              Otwórz w przestrzeni Feynmana →
            </a>
          </Button>
        </div>
      )}
    </div>
  );
}
