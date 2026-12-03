import React, { useMemo, useState } from "react";
import { Check, Copy, Link2, Search, X } from "lucide-react";
import { CLUSTERS, DESKS } from "../data/officeLayout";
import { encodeShareUrl, type DeskClaim } from "../services/dibsSync";

interface TeamRosterModalProps {
  isOpen: boolean;
  claimsByDesk: Map<number, DeskClaim[]>;
  allClaims: DeskClaim[];
  onClose: () => void;
  onJumpToDesk: (deskId: number) => void;
}

type FilterMode = "all" | "claimed" | "free" | "contested";

export const TeamRosterModal: React.FC<TeamRosterModalProps> = ({
  isOpen,
  claimsByDesk,
  allClaims,
  onClose,
  onJumpToDesk,
}) => {
  const [filter, setFilter] = useState<FilterMode>("all");
  const [query, setQuery] = useState("");
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const filteredDesks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DESKS.filter((desk) => {
      const list = claimsByDesk.get(desk.id) ?? [];
      if (filter === "claimed" && list.length === 0) return false;
      if (filter === "free" && list.length > 0) return false;
      if (filter === "contested" && list.length < 2) return false;
      if (!q) return true;
      return (
        desk.code.toLowerCase().includes(q) ||
        desk.clusterName.toLowerCase().includes(q) ||
        list.some((c) => c.name.toLowerCase().includes(q))
      );
    });
  }, [claimsByDesk, filter, query]);

  if (!isOpen) return null;

  const occupiedCount = DESKS.filter((d) => (claimsByDesk.get(d.id)?.length ?? 0) > 0).length;
  const contestedCount = DESKS.filter((d) => (claimsByDesk.get(d.id)?.length ?? 0) > 1).length;

  const handleCopySummary = async () => {
    const lines = [
      "Mutare Barițiu 1 — Rezumat Dibs Birouri",
      `Ocupate: ${occupiedCount}/${DESKS.length} | Disputate: ${contestedCount}`,
      "",
    ];
    for (const cluster of CLUSTERS) {
      lines.push(`${cluster.name}:`);
      const clusterDesks = DESKS.filter((d) => d.clusterId === cluster.id);
      for (const d of clusterDesks) {
        const claims = claimsByDesk.get(d.id) ?? [];
        const who =
          claims.length === 0
            ? "Liber"
            : claims.map((c) => (c.note ? `${c.name} (${c.note})` : c.name)).join(" / ");
        lines.push(`  ${d.code} (${d.seatLabel}): ${who}`);
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleCopyShareLink = async () => {
    try {
      const shareUrl = encodeShareUrl(allClaims);
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-xs sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Lista completă a birourilor și a echipei"
    >
      <div
        className="flex max-h-[86dvh] w-full max-w-2xl flex-col rounded-t-2xl border border-[#DDD7CB] bg-[#FAF9F6] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E7E2D8] px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#18191C]">Situația pe toate 18 birourile</h2>
            <p className="text-xs text-[#646058]">
              {occupiedCount} din {DESKS.length} au cel puțin un dibs · {contestedCount} disputate · {allClaims.length} opțiuni totale
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#5E5B54] hover:bg-[#ECE8DF] hover:text-[#18191C]"
            aria-label="Închide lista"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col gap-2.5 border-b border-[#E7E2D8] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8C877E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Caută nume coleg sau cod birou (ex: B-04)..."
              className="w-full rounded-xl border border-[#D8D3C8] bg-white py-2 pr-3 pl-9 text-xs text-[#18191C] focus:border-[#18191C] focus:outline-none"
            />
          </div>
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                ["all", "Toate"],
                ["free", "Libere"],
                ["claimed", "Cu dibs"],
                ["contested", "Disputate"],
              ] as Array<[FilterMode, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                  filter === key
                    ? "bg-[#18191C] text-[#F4F2ED]"
                    : "bg-[#EFECE5] text-[#4C4942] hover:bg-[#E5E0D5]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Desk list */}
        <div className="flex-1 divide-y divide-[#ECE7DD] overflow-y-auto px-5 py-2">
          {filteredDesks.map((desk) => {
            const list = claimsByDesk.get(desk.id) ?? [];
            return (
              <button
                key={desk.id}
                type="button"
                onClick={() => {
                  onJumpToDesk(desk.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-[#F2EFE8]/70 rounded-lg px-2 -mx-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num rounded bg-[#EFECE5] px-1.5 py-0.5 text-xs font-semibold text-[#18191C]">
                      {desk.code}
                    </span>
                    <span className="truncate text-sm font-medium text-[#18191C]">
                      {desk.clusterName}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#6B675F]">
                    {desk.seatLabel} · {desk.windowView}
                  </p>
                </div>

                <div className="flex max-w-[46%] flex-wrap justify-end gap-1">
                  {list.length === 0 ? (
                    <span className="rounded-full border border-[#D8D3C8] px-2.5 py-0.5 text-xs text-[#6B675F]">
                      Liber
                    </span>
                  ) : (
                    list.map((c) => (
                      <span
                        key={c.claimId}
                        className={`truncate rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          list.length > 1
                            ? "bg-[#FCECE8] text-[#9B2C1B] border border-[#E8BEB5]"
                            : "bg-[#FFF5D9] text-[#18191C] border border-[#E5C170]"
                        }`}
                      >
                        {c.name}
                      </span>
                    ))
                  )}
                </div>
              </button>
            );
          })}
          {filteredDesks.length === 0 && (
            <p className="py-8 text-center text-xs text-[#6B675F]">Niciun rezultat pentru filtrul curent.</p>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E2D8] bg-[#F4F2ED] px-5 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:rounded-b-2xl">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFCAC0] bg-white px-3 py-2 text-xs font-medium text-[#18191C] hover:border-[#18191C]"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-[#2D8A56]" /> : <Link2 className="h-3.5 w-3.5" />}
            {copiedLink ? "Link copiat!" : "Copiază link cu dibs-urile"}
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#18191C] px-3.5 py-2 text-xs font-semibold text-[#F4F2ED] hover:bg-[#2F3136]"
          >
            {copiedSummary ? <Check className="h-3.5 w-3.5 text-[#7BD49B]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedSummary ? "Copiat pentru WhatsApp!" : "Copiază rezumatul"}
          </button>
        </div>
      </div>
    </div>
  );
};
