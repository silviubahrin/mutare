import React, { useEffect, useMemo, useState } from "react";
import { Coffee, Compass, Dices, Expand, Pencil, Plus, Trash2, X } from "lucide-react";
import { CONTESTED_QUIPS, DESKS, type DeskSpec } from "../data/officeLayout";
import type { DeskClaim } from "../services/dibsSync";

interface DeskSheetProps {
  desk: DeskSpec | null;
  claims: DeskClaim[];
  userName: string;
  onUserNameChange: (name: string) => void;
  onAddClaim: (deskId: number, name: string, note: string) => void;
  onUpdateClaim: (claim: DeskClaim, newName: string, newNote: string) => void;
  onRemoveClaim: (claimId: string) => void;
  onClose: () => void;
  onOpenPhoto: (photos: string[], index: number) => void;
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
  onOpenPhoto,
}) => {
  const [nameInput, setNameInput] = useState(userName);
  const [noteInput, setNoteInput] = useState("");
  const [editingClaimId, setEditingClaimId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editNote, setEditNote] = useState("");
  const [tieWinner, setTieWinner] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    setNameInput(userName);
  }, [userName]);

  useEffect(() => {
    setNoteInput("");
    setEditingClaimId(null);
    setTieWinner(null);
    setRolling(false);
  }, [desk?.id]);

  const quip = useMemo(() => {
    if (!desk || claims.length < 2) return "";
    return CONTESTED_QUIPS[(desk.id + claims.length) % CONTESTED_QUIPS.length];
  }, [desk, claims.length]);

  if (!desk) return null;

  const base = import.meta.env.BASE_URL;
  const dividerLabel = desk.dividerTone === "mustard" ? "Muștar" : "Gri piatră";
  const dividerColor = desk.dividerTone === "mustard" ? "#D8A13B" : "#D8D6D0";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) return;
    onUserNameChange(cleanName);
    onAddClaim(desk.id, cleanName, noteInput.trim());
    setNoteInput("");
  };

  const handleTieBreaker = () => {
    if (claims.length < 2 || rolling) return;
    setRolling(true);
    setTieWinner(null);
    let ticks = 0;
    const interval = window.setInterval(() => {
      const pick = claims[ticks % claims.length];
      setTieWinner(pick.name);
      ticks += 1;
      if (ticks > 9) {
        window.clearInterval(interval);
        const winner = claims[Math.floor(Math.random() * claims.length)];
        setTieWinner(winner.name);
        setRolling(false);
      }
    }, 95);
  };

  return (
    <aside
      className="pointer-events-auto fixed inset-x-0 bottom-0 z-30 flex max-h-[82dvh] flex-col rounded-t-2xl border-t border-[#D8D3C8] bg-[#FAF9F6]/96 shadow-xl backdrop-blur-md md:inset-x-auto md:top-20 md:right-5 md:bottom-5 md:w-[375px] md:max-h-none md:rounded-2xl md:border"
      aria-label={`Detalii birou ${desk.code}`}
    >
      {/* Mobile drag indicator */}
      <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-[#CFCAC0] md:hidden" />

      {/* Header */}
      <div className="flex items-start justify-between border-b border-[#E7E2D8] px-4 pt-3 pb-3 sm:px-5 sm:pt-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono-num rounded-md bg-[#18191C] px-2 py-0.5 text-xs font-semibold text-[#F4F2ED]">
              {desk.code}
            </span>
            <span className="text-xs font-medium text-[#646058]">{desk.clusterName}</span>
          </div>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-[#18191C]">
            {desk.seatLabel}
          </h2>
          <p className="text-xs text-[#646058]">{desk.vibeTag}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1.5 text-[#5E5B54] hover:bg-[#ECE8DF] hover:text-[#18191C]"
          aria-label="Închide panoul biroului"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5 sm:px-5">
        {/* Physical attributes */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="rounded-xl border border-[#E5E0D6] bg-white px-2.5 py-2">
            <div className="flex items-center gap-1 text-[#6B675F]">
              <Compass className="h-3.5 w-3.5" />
              <span>Orientare</span>
            </div>
            <p className="mt-1 font-medium text-[#18191C]">{desk.windowView}</p>
          </div>
          <div className="rounded-xl border border-[#E5E0D6] bg-white px-2.5 py-2">
            <div className="flex items-center gap-1 text-[#6B675F]">
              <Coffee className="h-3.5 w-3.5" />
              <span>Bucătărie</span>
            </div>
            <p className="mt-1 font-medium text-[#18191C]">{desk.kitchenSteps}</p>
          </div>
          <div className="rounded-xl border border-[#E5E0D6] bg-white px-2.5 py-2">
            <div className="flex items-center gap-1 text-[#6B675F]">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                style={{ backgroundColor: dividerColor }}
              />
              <span>Divizor</span>
            </div>
            <p className="mt-1 truncate font-medium text-[#18191C]">
              {dividerLabel}
            </p>
          </div>
        </div>

        {/* Real-life walk-through photos of this exact cluster */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs text-[#6B675F]">
            <span>Poze reale din această zonă</span>
            <span>Apasă pe poză pentru zoom</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {desk.photos.map((photoPath, idx) => (
              <button
                key={photoPath}
                type="button"
                onClick={() => onOpenPhoto(desk.photos, idx)}
                className="group relative h-24 w-36 shrink-0 overflow-hidden rounded-xl border border-[#DDD7CB] bg-[#EAE6DC]"
              >
                <img
                  src={`${base}${photoPath}`}
                  alt={`${desk.clusterName} poză ${idx + 1}`}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute right-1.5 bottom-1.5 rounded-full bg-black/55 p-1 text-white opacity-85">
                  <Expand className="h-3 w-3" />
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Contested notice & mini tie-breaker game */}
        {claims.length > 1 && (
          <div className="rounded-xl border border-[#E8BEB5] bg-[#FDF1EE] p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#9B2C1B]">
                  {claims.length} persoane vor {desk.code}
                </p>
                <p className="text-xs text-[#7B3529]">{quip}</p>
              </div>
              <button
                type="button"
                onClick={handleTieBreaker}
                disabled={rolling}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#18191C] px-2.5 py-1.5 text-xs font-medium text-[#F4F2ED] hover:bg-[#2F3136] disabled:opacity-60"
              >
                <Dices className="h-3.5 w-3.5" />
                {rolling ? "Se alege..." : "Dă cu banul"}
              </button>
            </div>
            {tieWinner && (
              <p className="mt-2 border-t border-[#E8BEB5] pt-2 text-xs font-medium text-[#18191C]">
                Baraj amical:{" "}
                <span className="font-semibold text-[#9B2C1B]">{tieWinner}</span>{" "}
                {rolling ? "" : "ia locul azi (restul dau cafeaua)."}
              </p>
            )}
          </div>
        )}

        {/* Current Dibs List (Anyone can edit or delete — zero login friction) */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#18191C]">
              Dibs pe {desk.code} ({claims.length})
            </h3>
            {claims.length === 0 && (
              <span className="text-xs text-[#5E7A52] font-medium">Loc liber</span>
            )}
          </div>

          {claims.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D6D1C6] bg-white/60 px-3 py-4 text-center text-xs text-[#6B675F]">
              Nimeni nu a pus dibs aici încă. Scrie-ți numele mai jos și revendică-l.
            </div>
          ) : (
            <ul className="space-y-2">
              {claims.map((claim, idx) => {
                const isEditing = editingClaimId === claim.claimId;
                return (
                  <li
                    key={claim.claimId}
                    className="rounded-xl border border-[#E5E0D6] bg-white px-3 py-2.5"
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Nume"
                          className="w-full rounded-lg border border-[#D4CFC4] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#18191C] focus:border-[#18191C] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="Notiță opțională"
                          className="w-full rounded-lg border border-[#D4CFC4] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#18191C] focus:border-[#18191C] focus:outline-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingClaimId(null)}
                            className="rounded-lg px-2.5 py-1 text-xs text-[#646058] hover:bg-[#F1EEE7]"
                          >
                            Anulează
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!editName.trim()) return;
                              onUpdateClaim(claim, editName.trim(), editNote.trim());
                              setEditingClaimId(null);
                            }}
                            className="rounded-lg bg-[#18191C] px-2.5 py-1 text-xs font-medium text-[#F4F2ED]"
                          >
                            Salvează
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-[11px] font-semibold text-[#8C877E]">
                              #{idx + 1}
                            </span>
                            <span className="truncate text-sm font-semibold text-[#18191C]">
                              {claim.name}
                            </span>
                          </div>
                          {claim.note && (
                            <p className="mt-0.5 pl-5 text-xs text-[#646058]">{claim.note}</p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClaimId(claim.claimId);
                              setEditName(claim.name);
                              setEditNote(claim.note ?? "");
                            }}
                            className="rounded-md p-1 text-[#7D786F] hover:bg-[#F0ECE4] hover:text-[#18191C]"
                            title="Editează"
                            aria-label={`Editează dibs pentru ${claim.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveClaim(claim.claimId)}
                            className="rounded-md p-1 text-[#7D786F] hover:bg-[#FCECE8] hover:text-[#C44B37]"
                            title="Scoate dibs"
                            aria-label={`Șterge dibs pentru ${claim.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      </div>

      {/* Add Claim Form pinned at sheet bottom */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-[#E7E2D8] bg-[#F4F2ED]/85 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:rounded-b-2xl sm:px-5 sm:pb-4"
      >
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              required
              maxLength={40}
              placeholder="Numele tău (ex: Silviu)"
              className="w-full rounded-xl border border-[#D4CFC4] bg-white px-3 py-2 text-sm text-[#18191C] placeholder:text-[#8E897F] focus:border-[#18191C] focus:outline-none"
            />
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              maxLength={80}
              placeholder="Notiță scurtă (opțional)"
              className="w-full rounded-xl border border-[#D4CFC4] bg-white px-3 py-2 text-sm text-[#18191C] placeholder:text-[#8E897F] focus:border-[#18191C] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!nameInput.trim()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#18191C] px-4 py-2.5 text-sm font-semibold text-[#F4F2ED] transition hover:bg-[#2C2E33] disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            {claims.length > 0 ? `Adaugă-mă și pe mine la ${desk.code}` : `Pune dibs pe ${desk.code}`}
          </button>
        </div>
      </form>
    </aside>
  );
};

// Reference total count explicitly to match desk spec
void DESKS;
