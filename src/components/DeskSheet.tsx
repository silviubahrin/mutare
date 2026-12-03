import React, { useEffect, useState } from "react";
import { Check, Dices, Pencil, Plus, Trash2, X } from "lucide-react";
import type { DeskSpec } from "../data/officeLayout";
import type { DeskClaim } from "../services/dibsSync";

interface DeskSheetProps {
  desk: DeskSpec | null;
  claims: DeskClaim[];
  userName: string;
  onUserNameChange: (name: string) => void;
  onAddClaim: (deskId: number, name: string) => void;
  onUpdateClaim: (claim: DeskClaim, newName: string) => void;
  onRemoveClaim: (claimId: string) => void;
  onClose: () => void;
}

export const DeskSheet: React.FC<DeskSheetProps> = ({
  desk,
  claims,
  userName,
  onUserNameChange,
  onAddClaim,
  onUpdateClaim,
  onRemoveClaim,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(userName);
  const [editingClaimId, setEditingClaimId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [tieWinner, setTieWinner] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    setNameInput(userName);
  }, [userName]);

  useEffect(() => {
    setEditingClaimId(null);
    setTieWinner(null);
    setRolling(false);
  }, [desk?.id]);

  if (!desk) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) return;
    onUserNameChange(cleanName);
    onAddClaim(desk.id, cleanName);
  };

  const handleTieBreaker = () => {
    if (claims.length < 2 || rolling) return;
    setRolling(true);
    setTieWinner(null);
    let ticks = 0;
    const interval = window.setInterval(() => {
      setTieWinner(claims[ticks % claims.length].name);
      ticks += 1;
      if (ticks > 9) {
        window.clearInterval(interval);
        const winner = claims[Math.floor(Math.random() * claims.length)];
        setTieWinner(winner.name);
        setRolling(false);
      }
    }, 90);
  };

  return (
    <aside
      className="pointer-events-auto fixed inset-x-0 bottom-0 z-30 flex max-h-[78dvh] flex-col rounded-t-2xl border-t border-[#D8D3C8] bg-[#FAF9F6]/96 shadow-xl backdrop-blur-md md:inset-x-auto md:top-20 md:right-5 md:bottom-5 md:w-[360px] md:max-h-none md:rounded-2xl md:border"
      aria-label={`Birou ${desk.code}`}
    >
      <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#CFCAC0] md:hidden" />

      {/* Big Bold Header */}
      <div className="flex items-center justify-between border-b border-[#E7E2D8] px-5 pt-3 pb-3.5 sm:pt-4">
        <div className="flex items-center gap-3">
          <span className="font-mono-num text-3xl font-extrabold tracking-tight text-[#18191C]">
            {desk.code}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              desk.dividerTone === "mustard"
                ? "bg-[#FFF3CF] text-[#7D5810]"
                : "bg-[#EAE7DF] text-[#3F3D38]"
            }`}
          >
            {desk.clusterName}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-2 text-[#5E5B54] hover:bg-[#ECE8DF] hover:text-[#18191C]"
          aria-label="Închide"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Claims List */}
      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {claims.length > 1 && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E8BEB5] bg-[#FDF1EE] px-3.5 py-2.5">
            <span className="text-sm font-bold text-[#9B2C1B]">
              Disputat ({claims.length})
            </span>
            <button
              type="button"
              onClick={handleTieBreaker}
              disabled={rolling}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#18191C] px-3 py-1.5 text-xs font-bold text-[#F4F2ED] hover:bg-[#2F3136] disabled:opacity-60"
            >
              <Dices className="h-3.5 w-3.5" />
              {rolling ? "..." : "Dă cu banul"}
            </button>
          </div>
        )}

        {tieWinner && (
          <div className="rounded-xl bg-[#FFF6DF] px-3.5 py-2.5 text-sm font-bold text-[#18191C] border border-[#E5C170]">
            Baraj: <span className="text-[#9B2C1B]">{tieWinner}</span>
          </div>
        )}

        {claims.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D6D1C6] bg-white/60 px-4 py-8 text-center text-base font-bold text-[#757067]">
            Loc liber
          </div>
        ) : (
          <ul className="space-y-2.5">
            {claims.map((claim) => {
              const isEditing = editingClaimId === claim.claimId;
              return (
                <li
                  key={claim.claimId}
                  className="rounded-xl border border-[#E2DDD2] bg-white px-3.5 py-3"
                >
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && editName.trim()) {
                            onUpdateClaim(claim, editName.trim());
                            setEditingClaimId(null);
                          }
                        }}
                        autoFocus
                        maxLength={40}
                        className="flex-1 rounded-lg border border-[#18191C] bg-[#FAF9F6] px-2.5 py-1.5 text-base font-bold text-[#18191C] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!editName.trim()) return;
                          onUpdateClaim(claim, editName.trim());
                          setEditingClaimId(null);
                        }}
                        className="rounded-lg bg-[#18191C] p-2 text-[#F4F2ED]"
                        aria-label="Salvează"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-base font-bold text-[#18191C]">
                        {claim.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClaimId(claim.claimId);
                            setEditName(claim.name);
                          }}
                          className="rounded-lg p-1.5 text-[#7D786F] hover:bg-[#F0ECE4] hover:text-[#18191C]"
                          aria-label={`Editează ${claim.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveClaim(claim.claimId)}
                          className="rounded-lg p-1.5 text-[#7D786F] hover:bg-[#FCECE8] hover:text-[#C44B37]"
                          aria-label={`Șterge ${claim.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Single bold input + big CTA */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-[#E7E2D8] bg-[#F4F2ED]/90 px-5 pt-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:rounded-b-2xl sm:pb-5"
      >
        <div className="flex flex-col gap-2.5">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            required
            maxLength={40}
            placeholder="Numele tău"
            className="w-full rounded-xl border border-[#CFCAC0] bg-white px-4 py-3 text-base font-semibold text-[#18191C] placeholder:text-[#8E897F] focus:border-[#18191C] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!nameInput.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18191C] px-4 py-3.5 text-base font-bold text-[#F4F2ED] transition hover:bg-[#2C2E33] disabled:opacity-45"
          >
            <Plus className="h-5 w-5" />
            Dibs pe {desk.code}
          </button>
        </div>
      </form>
    </aside>
  );
};
