import React from "react";
import { Coffee, DoorOpen, Trees } from "lucide-react";
import { CLUSTERS, DESKS, type DeskSpec } from "../data/officeLayout";
import type { DeskClaim } from "../services/dibsSync";

interface Blueprint2DProps {
  claimsByDesk: Map<number, DeskClaim[]>;
  selectedDeskId: number | null;
  hoveredDeskId: number | null;
  onSelectDesk: (deskId: number) => void;
  onHoverDesk: (deskId: number | null) => void;
}

function toSvgX(worldX: number): number {
  return 72 + ((worldX + 5.2) / 10.4) * 580;
}

function toSvgY(worldZ: number): number {
  return 68 + ((worldZ + 5.8) / 11.6) * 720;
}

export const Blueprint2D: React.FC<Blueprint2DProps> = ({
  claimsByDesk,
  selectedDeskId,
  hoveredDeskId,
  onSelectDesk,
  onHoverDesk,
}) => {
  const renderDeskNode = (desk: DeskSpec) => {
    const claims = claimsByDesk.get(desk.id) ?? [];
    const isSelected = selectedDeskId === desk.id;
    const isHovered = hoveredDeskId === desk.id;
    const isContested = claims.length > 1;
    const isClaimed = claims.length === 1;

    const isDuo = desk.clusterId === "E";
    const duoCenterSvgX = toSvgX(CLUSTERS.find((c) => c.id === "E")!.center[0]);
    const sx = isDuo ? duoCenterSvgX + (desk.id === 17 ? -34 : 34) : toSvgX(desk.position[0]);
    const sy = toSvgY(desk.position[2]);
    const w = isDuo ? 56 : 76;
    const h = isDuo ? 88 : 50;

    let fill = "#FAF8F4";
    let stroke = "#C8C3B8";
    let textColor = "#18191C";

    if (isClaimed) {
      fill = "#FFF6DF";
      stroke = "#D8A13B";
    } else if (isContested) {
      fill = "#FCECE8";
      stroke = "#C44B37";
      textColor = "#9E2E1D";
    }

    if (isSelected || isHovered) {
      stroke = "#18191C";
    }

    const displayNames = claims.map((c) => c.name.trim());

    return (
      <g
        key={desk.id}
        transform={`translate(${sx}, ${sy})`}
        onClick={() => onSelectDesk(desk.id)}
        onMouseEnter={() => onHoverDesk(desk.id)}
        onMouseLeave={() => onHoverDesk(null)}
        className="cursor-pointer"
        role="button"
        tabIndex={0}
        aria-label={`Birou ${desk.code}`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectDesk(desk.id);
          }
        }}
      >
        {isSelected && (
          <rect
            x={-w / 2 - 5}
            y={-h / 2 - 5}
            width={w + 10}
            height={h + 10}
            rx={8}
            fill="none"
            stroke="#18191C"
            strokeWidth={2}
          />
        )}
        <rect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx={6}
          fill={fill}
          stroke={stroke}
          strokeWidth={isSelected ? 2.4 : 1.5}
        />
        <text
          x={0}
          y={displayNames.length > 1 ? -11 : -5}
          textAnchor="middle"
          fontSize="12"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          fill={textColor}
        >
          {String(desk.id).padStart(2, "0")}
        </text>
        {displayNames.length === 0 ? (
          <text x={0} y={12} textAnchor="middle" fontSize="11" fontWeight="500" fill="#7A766E">
            Liber
          </text>
        ) : (
          <text
            x={0}
            y={displayNames.length > 1 ? 3 : 12}
            textAnchor="middle"
            fontSize={displayNames.length > 1 ? "9.5" : "11"}
            fontWeight="700"
            fill={textColor}
          >
            {displayNames.map((nm, idx) => (
              <tspan key={idx} x={0} dy={idx === 0 ? 0 : 10}>
                {nm.slice(0, 11)}
              </tspan>
            ))}
          </text>
        )}
        {isContested && <circle cx={w / 2 - 6} cy={-h / 2 + 6} r={5} fill="#C44B37" />}
      </g>
    );
  };

  return (
    <div className="relative h-full w-full overflow-auto bg-[#F4F2ED] px-3 pt-24 pb-24 sm:px-8 sm:pt-24 sm:pb-24">
      <div className="mx-auto flex max-w-2xl flex-col items-center">
        <div className="relative w-full rounded-2xl border border-[#DDD7CB] bg-[#FAF9F6] p-2 sm:p-4 shadow-sm">
          <svg viewBox="0 0 800 880" className="h-auto w-full select-none" role="img" aria-label="Plan 2D 18 birouri">
            <rect x="676" y="40" width="102" height="748" rx="16" fill="#E6EFE2" stroke="#B7CEB0" />
            <g transform="translate(728, 250) rotate(90)">
              <text textAnchor="middle" fontSize="14" fontWeight="700" fill="#3D5E36" letterSpacing="0.06em">
                PARC & GEAMURI
              </text>
            </g>

            <path
              d="M 66 66 L 542 66 L 656 244 L 656 792 L 66 792 Z"
              fill="#35373D"
              stroke="#1E2024"
              strokeWidth="3"
              strokeLinejoin="round"
            />

            <g stroke="#89B4C4" strokeWidth="5" strokeLinecap="round">
              <line x1="564" y1="100" x2="634" y2="210" />
              <line x1="656" y1="290" x2="656" y2="380" />
              <line x1="656" y1="420" x2="656" y2="510" />
              <line x1="656" y1="550" x2="656" y2="640" />
              <line x1="656" y1="680" x2="656" y2="756" />
              <line x1="66" y1="120" x2="66" y2="200" />
            </g>

            <g>
              <line x1="145" y1="792" x2="245" y2="792" stroke="#6AC48B" strokeWidth="6" strokeLinecap="round" />
              <path
                d="M 168 758 L 222 704 M 222 704 L 200 708 M 222 704 L 218 726"
                stroke="#FAF8F4"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
              <text x="195" y="828" textAnchor="middle" fontSize="13" fontWeight="700" fill="#18191C">
                INTRARE
              </text>
            </g>

            <g>
              <line x1="382" y1="792" x2="462" y2="792" stroke="#D8A13B" strokeWidth="6" strokeLinecap="round" />
              <line x1="382" y1="792" x2="436" y2="816" stroke="#18191C" strokeWidth="3" strokeLinecap="round" />
              <text x="425" y="836" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7C4E2B">
                BUCĂTĂRIE →
              </text>
            </g>

            {[
              { x: toSvgX(3.65), y: toSvgY(-1.85) },
              { x: toSvgX(-1.25), y: toSvgY(-1.25) },
            ].map((col, idx) => (
              <circle key={idx} cx={col.x} cy={col.y} r={18} fill="#EFECE5" stroke="#BDB7AA" strokeWidth="2" />
            ))}

            {CLUSTERS.map((cluster) => {
              const cx = toSvgX(cluster.center[0]);
              const cy = toSvgY(cluster.center[1]);
              const color = cluster.dividerTone === "mustard" ? "#D8A13B" : "#DEDCD6";
              if (cluster.orientation === "ew") {
                return (
                  <g key={cluster.id} transform={`translate(${cx}, ${cy})`}>
                    <line x1="-78" y1="0" x2="78" y2="0" stroke={color} strokeWidth="6" strokeLinecap="round" />
                    {cluster.doubleCabinetEnd && (
                      <rect x="82" y="-48" width="12" height="96" rx="2" fill="#D9D5CD" stroke="#9B968B" />
                    )}
                  </g>
                );
              }
              return (
                <g key={cluster.id} transform={`translate(${cx}, ${cy})`}>
                  <line x1="0" y1="-44" x2="0" y2="44" stroke={color} strokeWidth="6" strokeLinecap="round" />
                </g>
              );
            })}

            {DESKS.map(renderDeskNode)}
          </svg>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-[#C8C3B8] bg-[#FAF8F4]" /> Liber
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-[#D8A13B] bg-[#FFF6DF]" /> Ocupat
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-[#C44B37] bg-[#FCECE8]" /> Disputat
            </span>
            <span className="inline-flex items-center gap-1">
              <Trees className="h-3.5 w-3.5 text-[#5E7A52]" /> Parc
            </span>
            <span className="inline-flex items-center gap-1">
              <Coffee className="h-3.5 w-3.5 text-[#8A633C]" /> Bucătărie
            </span>
            <span className="inline-flex items-center gap-1">
              <DoorOpen className="h-3.5 w-3.5 text-[#2D8A56]" /> Intrare
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
