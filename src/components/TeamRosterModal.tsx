import React, { useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { DESKS } from "../data/officeLayout";
import type { DeskClaim } from "../services/dibsSync";

interface TeamRosterModalProps {
  isOpen: boolean;
  claimsByDesk: Map<number, DeskClaim[]>;
  onClose: () => void;
  onJumpToDesk: (deskId: number) => void;
}

export const TeamRosterModal: React.FC<TeamRosterModalProps> = ({
  isOpen,
  claimsByDesk,
  onClose,
  onJumpToDesk,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const occupiedCount = DESKS.filter((d) => (claimsByDesk.get(d.id)?.length ?? 0) > 0).length;

  const handleCopyList = async () => {
    const lines = [`Barițiu 1 — Dibs (${occupiedCount}/${DESKS.length})`, ""];
    for (const d of DESKS) {
      const list = claimsByDesk.get(d.id) ?? [];
      const who = list.length === 0 ? "Liber" : list.map((c) => c.name).join(" / ");
      lines.push(`${d.code}: ${who}`);
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-xs sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Lista 18 birouri"
    >
      <div
        className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-2xl border border-[#DDD7CB] bg-[#FAF9F6] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E7E2D8] px-5 py-4">
          <h2 className="text-xl font-extrabold text-[#18191C]">
            Birouri ({occupiedCount}/{DESKS.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#5E5B54] hover:bg-[#ECE8DF] hover:text-[#18191C]"
            aria-label="Închide"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 divide-y divide-[#ECE7DD] overflow-y-auto px-5 py-2">
          {DESKS.map((desk) => {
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
                <span className="font-mono-num text-base font-extrabold text-[#18191C]">
                  {desk.code}
                </span>

                <div className="flex flex-wrap justify-end gap-1.5">
                  {list.length === 0 ? (
                    <span className="text-sm font-medium text-[#9A958B]">Liber</span>
                  ) : (
                    list.map((c) => (
                      <span
                        key={c.claimId}
                        className={`rounded-full px-3 py-0.5 text-sm font-bold ${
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
        </div>

        <div className="border-t border-[#E7E2D8] bg-[#F4F2ED] px-5 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:rounded-b-2xl">
          <button
            type="button"
            onClick={handleCopyList}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18191C] px-4 py-3 text-sm font-bold text-[#F4F2ED] hover:bg-[#2F3136]"
          >
            {copied ? <Check className="h-4 w-4 text-[#7BD49B]" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copiat!" : "Copiază lista"}
          </button>
        </div>
      </div>
    </div>
  );
};
