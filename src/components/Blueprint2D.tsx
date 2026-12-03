import React, { useState } from "react";
import { Coffee, DoorOpen, Eye, Layers, Trees } from "lucide-react";
import { CLUSTERS, DESKS, type DeskSpec } from "../data/officeLayout";
import type { DeskClaim } from "../services/dibsSync";

interface Blueprint2DProps {
  claimsByDesk: Map<number, DeskClaim[]>;
  selectedDeskId: number | null;
  hoveredDeskId: number | null;
  onSelectDesk: (deskId: number) => void;
  onHoverDesk: (deskId: number | null) => void;
}

// Map world coordinates (X in [-6.5, 6.5], Z in [-8, 7.6]) cleanly into SVG viewBox [0..820, 0..920]
function toSvgX(worldX: number): number {
  return 70 + ((worldX + 6.5) / 13.5) * 610;
}

function toSvgY(worldZ: number): number {
  return 76 + ((worldZ + 8.0) / 15.8) * 760;
}

export const Blueprint2D: React.FC<Blueprint2DProps> = ({
  claimsByDesk,
  selectedDeskId,
  hoveredDeskId,
  onSelectDesk,
  onHoverDesk,
}) => {
  const [showOriginalSketch, setShowOriginalSketch] = useState(false);

  const renderDeskNode = (desk: DeskSpec) => {
    const claims = claimsByDesk.get(desk.id) ?? [];
    const isSelected = selectedDeskId === desk.id;
    const isHovered = hoveredDeskId === desk.id;
    const isContested = claims.length > 1;
    const isClaimed = claims.length === 1;

    const isDuo = desk.clusterId === "E";
    const clusterCenterSvgX = toSvgX(CLUSTERS.find((c) => c.id === "E")!.center[0]);
    const sx = isDuo
      ? clusterCenterSvgX + (desk.id === 17 ? -32 : 32)
      : toSvgX(desk.position[0]);
    const sy = toSvgY(desk.position[2]);
    const w = isDuo ? 52 : 74;
    const h = isDuo ? 86 : 48;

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

    const firstLabel =
      claims.length === 0
        ? "Liber"
        : claims.length === 1
          ? claims[0].name.split(" ")[0]
          : `${claims[0].name.split(" ")[0]} +${claims.length - 1}`;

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
        aria-label={`Birou ${desk.code}, ${claims.length} dibs`}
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
            strokeWidth={1.8}
            strokeDasharray="4 3"
          />
        )}
        <rect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx={5}
          fill={fill}
          stroke={stroke}
          strokeWidth={isSelected ? 2.4 : 1.5}
        />
        <text
          x={0}
          y={-5}
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
          fill={textColor}
        >
          {String(desk.id).padStart(2, "0")}
        </text>
        <text
          x={0}
          y={11}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight={claims.length > 0 ? "600" : "400"}
          fill={claims.length > 0 ? textColor : "#7A766E"}
        >
          {firstLabel.slice(0, 10)}
        </text>
        {isContested && (
          <circle cx={w / 2 - 6} cy={-h / 2 + 6} r={5} fill="#C44B37" />
        )}
      </g>
    );
  };

  return (
    <div className="relative h-full w-full overflow-auto bg-[#F4F2ED] px-3 pt-24 pb-36 sm:px-8 sm:pt-24 sm:pb-32">
      <div className="mx-auto flex max-w-4xl flex-col items-center">
        <div className="mb-3 flex w-full max-w-2xl items-center justify-between gap-2">
          <div className="text-xs font-medium text-[#5E5B54]">
            Plan 2D fidel schiței — apasă pe orice birou (01–18)
          </div>
          <button
            type="button"
            onClick={() => setShowOriginalSketch((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              showOriginalSketch
                ? "border-[#18191C] bg-[#18191C] text-[#F4F2ED]"
                : "border-[#D6D1C6] bg-white/80 text-[#18191C] hover:border-[#18191C]/50"
            }`}
          >
            {showOriginalSketch ? <Layers className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showOriginalSketch ? "Înapoi la plan vector" : "Compară cu schița"}
          </button>
        </div>

        {showOriginalSketch ? (
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#DDD7CB] bg-white p-2 shadow-sm">
            <img
              src={`${import.meta.env.BASE_URL}photos/sketch.jpg`}
              alt="Schița originală a biroului desenată de mână"
              className="mx-auto max-h-[62dvh] w-auto max-w-full rounded-xl object-contain"
            />
            <p className="px-2 pt-2 text-center text-xs text-[#6B675F]">
              Schița originală: 4 insule × 4 locuri + 1 pod × 2 locuri, Intrarea stânga-jos, Park Windows dreapta.
            </p>
          </div>
        ) : (
          <div className="relative w-full max-w-2xl rounded-2xl border border-[#DDD7CB] bg-[#FAF9F6] p-2 sm:p-4 shadow-sm">
            <svg
              viewBox="0 0 820 920"
              className="h-auto w-full select-none"
              role="img"
              aria-label="Plan interactiv 2D cu cele 18 birouri"
            >
              {/* Exterior Parcul I.L. Caragiale strip on right */}
              <rect x="692" y="42" width="108" height="780" rx="16" fill="#E6EFE2" stroke="#B7CEB0" strokeWidth="1.2" />
              <g transform="translate(746, 260) rotate(90)">
                <text textAnchor="middle" fontSize="14" fontWeight="600" fill="#3D5E36" letterSpacing="0.06em">
                  PARCUL CARAGIALE & GEAMURI
                </text>
              </g>
              {/* Subtle tree canopies */}
              {[120, 210, 390, 500, 620].map((cy, idx) => (
                <circle
                  key={cy}
                  cx={idx % 2 === 0 ? 748 : 736}
                  cy={cy}
                  r={idx % 2 === 0 ? 22 : 17}
                  fill="#90B085"
                  opacity="0.45"
                />
              ))}

              {/* Main office floorplate */}
              <path
                d="M 62 70 L 580 70 L 672 170 L 672 820 L 62 820 Z"
                fill="#35373D"
                stroke="#1E2024"
                strokeWidth="3"
                strokeLinejoin="round"
              />

              {/* Carpet tile grid hint */}
              {[160, 260, 360, 460, 560].map((gx) => (
                <line key={gx} x1={gx} y1="74" x2={gx} y2="816" stroke="#FFFFFF" strokeOpacity="0.04" />
              ))}
              {[180, 280, 380, 480, 580, 680].map((gy) => (
                <line key={gy} x1="66" y1={gy} x2="668" y2={gy} stroke="#FFFFFF" strokeOpacity="0.04" />
              ))}

              {/* Windows along east facade */}
              <g stroke="#89B4C4" strokeWidth="5" strokeLinecap="round">
                <line x1="600" y1="92" x2="648" y2="144" />
                <line x1="672" y1="210" x2="672" y2="305" />
                <line x1="672" y1="345" x2="672" y2="445" />
                <line x1="672" y1="485" x2="672" y2="585" />
                <line x1="672" y1="625" x2="672" y2="705" />
                {/* Duo pod narrow side window */}
                <line x1="62" y1="150" x2="62" y2="230" />
              </g>

              {/* Geometric arch mural marker along west wall */}
              <g stroke="#E5DFD3" strokeOpacity="0.45" fill="none" strokeWidth="1.5">
                <path d="M 64 250 A 26 26 0 0 1 64 310" />
                <path d="M 64 330 A 26 26 0 0 1 64 390" />
              </g>

              {/* Kitchen zone bottom-right (from entrance right edge up to Insula C) */}
              <rect
                x="412"
                y="686"
                width="246"
                height="122"
                rx="10"
                fill="#EAE4D7"
                stroke="#C9C0AF"
                strokeWidth="1.5"
              />
              <rect x="440" y="704" width="188" height="32" rx="4" fill="#F8F6F1" stroke="#B6AE9E" />
              <rect x="580" y="748" width="54" height="44" rx="4" fill="#2A2B2E" />
              <text x="534" y="724" textAnchor="middle" fontSize="11" fontWeight="600" fill="#3B3832">
                BUCĂTĂRIE & ESPRESSOR
              </text>

              {/* Entrance arrow bottom-left */}
              <g>
                <line x1="120" y1="818" x2="230" y2="818" stroke="#6AC48B" strokeWidth="6" strokeLinecap="round" />
                <path
                  d="M 145 786 L 205 724 M 205 724 L 182 728 M 205 724 L 201 747"
                  stroke="#FAF8F4"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                <text x="168" y="852" textAnchor="middle" fontSize="13" fontWeight="600" fill="#18191C">
                  INTRARE PRINCIPALĂ
                </text>
              </g>

              {/* Structural round columns */}
              {[
                { x: toSvgX(4.3), y: toSvgY(-2.8) },
                { x: toSvgX(-1.6), y: toSvgY(-2.4) },
              ].map((col, idx) => (
                <circle
                  key={idx}
                  cx={col.x}
                  cy={col.y}
                  r={19}
                  fill="#EFECE5"
                  stroke="#BDB7AA"
                  strokeWidth="2"
                />
              ))}

              {/* Cluster divider bars & end cabinet hints */}
              {CLUSTERS.map((cluster) => {
                const cx = toSvgX(cluster.center[0]);
                const cy = toSvgY(cluster.center[1]);
                const color = cluster.dividerTone === "mustard" ? "#D8A13B" : "#DEDCD6";
                if (cluster.orientation === "ew") {
                  return (
                    <g key={cluster.id} transform={`translate(${cx}, ${cy})`}>
                      <line x1="-80" y1="0" x2="80" y2="0" stroke={color} strokeWidth="6" strokeLinecap="round" />
                      {cluster.doubleCabinetEnd && (
                        <rect x="82" y="-50" width="12" height="100" rx="2" fill="#D9D5CD" stroke="#9B968B" />
                      )}
                      <text x="0" y="-66" textAnchor="middle" fontSize="11" fontWeight="600" fill="#E8E4DB">
                        {cluster.name}
                      </text>
                    </g>
                  );
                }
                return (
                  <g key={cluster.id} transform={`translate(${cx}, ${cy})`}>
                    <line x1="0" y1="-48" x2="0" y2="48" stroke={color} strokeWidth="6" strokeLinecap="round" />
                    <text x="0" y="-62" textAnchor="middle" fontSize="11" fontWeight="600" fill="#E8E4DB">
                      {cluster.name}
                    </text>
                  </g>
                );
              })}

              {/* 18 Interactive Desks */}
              {DESKS.map(renderDeskNode)}
            </svg>

            {/* Minimal bottom legend */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#57534E]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-[#C8C3B8] bg-[#FAF8F4]" /> Liber
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-[#D8A13B] bg-[#FFF6DF]" /> 1 Dibs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-[#C44B37] bg-[#FCECE8]" /> Disputat (2+)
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
        )}
      </div>
    </div>
  );
};
