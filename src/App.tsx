import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  ChevronRight,
  Map as MapIcon,
  Users,
} from "lucide-react";
import {
  CAMERA_TOUR_STOPS,
  CLUSTERS,
  DESKS,
} from "./data/officeLayout";
import {
  applyEnvelope,
  fetchRemoteState,
  getSortedClaims,
  loadLocalCrdt,
  loadSavedName,
  makeClaimId,
  mergeCrdt,
  pushEnvelope,
  saveLocalCrdt,
  saveUserName,
  type DeskClaim,
} from "./services/dibsSync";
import { OfficeScene3D, type CameraPose } from "./components/OfficeScene3D";
import { Blueprint2D } from "./components/Blueprint2D";
import { DeskSheet } from "./components/DeskSheet";
import { TeamRosterModal } from "./components/TeamRosterModal";

type JourneyStep = "place" | "tour" | "dibs";
type ViewMode = "3d" | "2d";

export function App() {
  const [step, setStep] = useState<JourneyStep>("place");
  const [viewMode, setViewMode] = useState<ViewMode>("3d");
  const [tourIndex, setTourIndex] = useState(0);
  const [selectedDeskId, setSelectedDeskId] = useState<number | null>(null);
  const [hoveredDeskId, setHoveredDeskId] = useState<number | null>(null);
  const [rosterOpen, setRosterOpen] = useState(false);

  const [userName, setUserName] = useState<string>(() => loadSavedName());
  const [crdt, setCrdt] = useState(() => loadLocalCrdt());

  const crdtRef = useRef(crdt);
  crdtRef.current = crdt;

  const [cameraPose, setCameraPose] = useState<CameraPose>(() => ({
    position: CAMERA_TOUR_STOPS[0].position,
    target: CAMERA_TOUR_STOPS[0].target,
    stamp: 1,
  }));

  const syncFromCloud = useCallback(async () => {
    const remote = await fetchRemoteState();
    if (!remote) return;
    setCrdt((prev) => {
      const { next, changed } = mergeCrdt(prev, remote);
      if (changed) saveLocalCrdt(next);
      return changed ? next : prev;
    });
  }, []);

  useEffect(() => {
    void syncFromCloud();
    const timer = window.setInterval(() => {
      void syncFromCloud();
    }, 4000);
    const onFocus = () => void syncFromCloud();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [syncFromCloud]);

  const allClaims = useMemo(() => getSortedClaims(crdt), [crdt]);

  const claimsByDesk = useMemo(() => {
    const map = new Map<number, DeskClaim[]>();
    for (const c of allClaims) {
      const list = map.get(c.deskId) ?? [];
      list.push(c);
      map.set(c.deskId, list);
    }
    return map;
  }, [allClaims]);

  const occupiedDesksCount = useMemo(
    () => DESKS.filter((d) => (claimsByDesk.get(d.id)?.length ?? 0) > 0).length,
    [claimsByDesk],
  );

  const focusDesk = useCallback((deskId: number) => {
    setSelectedDeskId(deskId);
    setStep("dibs");
    const desk = DESKS.find((d) => d.id === deskId);
    const cluster = desk ? CLUSTERS.find((c) => c.id === desk.clusterId) : null;
    if (cluster) {
      setCameraPose({
        position: cluster.cameraPreset.position,
        target: cluster.cameraPreset.target,
        stamp: Date.now(),
      });
    }
  }, []);

  const goStep = (nextStep: JourneyStep) => {
    setStep(nextStep);
    if (nextStep === "place") {
      setSelectedDeskId(null);
      setCameraPose({
        position: CAMERA_TOUR_STOPS[0].position,
        target: CAMERA_TOUR_STOPS[0].target,
        stamp: Date.now(),
      });
    } else if (nextStep === "tour") {
      setSelectedDeskId(null);
      const stop = CAMERA_TOUR_STOPS[tourIndex];
      setCameraPose({
        position: stop.position,
        target: stop.target,
        stamp: Date.now(),
      });
    } else if (nextStep === "dibs") {
      setCameraPose({
        position: [-7.2, 12.2, 9.6],
        target: [0.1, 0.3, -0.1],
        stamp: Date.now(),
      });
    }
  };

  const selectTourStop = (idx: number) => {
    const safeIdx = (idx + CAMERA_TOUR_STOPS.length) % CAMERA_TOUR_STOPS.length;
    setTourIndex(safeIdx);
    setViewMode("3d");
    const stop = CAMERA_TOUR_STOPS[safeIdx];
    setCameraPose({
      position: stop.position,
      target: stop.target,
      stamp: Date.now(),
    });
  };

  const handleUserNameChange = (name: string) => {
    setUserName(name);
    saveUserName(name);
  };

  const handleAddClaim = (deskId: number, name: string) => {
    const now = Date.now();
    const claim: DeskClaim = {
      claimId: makeClaimId(),
      deskId,
      name,
      createdAt: now,
      updatedAt: now,
    };
    const env = { v: 1 as const, op: "upsert" as const, claim };
    setCrdt((prev) => {
      const { next } = applyEnvelope(prev, env);
      saveLocalCrdt(next);
      return next;
    });
    void pushEnvelope(env).then((merged) => {
      if (!merged) return;
      setCrdt((prev) => {
        const { next, changed } = mergeCrdt(prev, merged);
        if (changed) saveLocalCrdt(next);
        return changed ? next : prev;
      });
    });
  };

  const handleUpdateClaim = (claim: DeskClaim, newName: string) => {
    const updated: DeskClaim = {
      ...claim,
      name: newName,
      updatedAt: Math.max(Date.now(), (claim.updatedAt ?? claim.createdAt) + 1),
    };
    const env = { v: 1 as const, op: "upsert" as const, claim: updated };
    setCrdt((prev) => {
      const { next } = applyEnvelope(prev, env);
      saveLocalCrdt(next);
      return next;
    });
    void pushEnvelope(env).then((merged) => {
      if (!merged) return;
      setCrdt((prev) => {
        const { next, changed } = mergeCrdt(prev, merged);
        if (changed) saveLocalCrdt(next);
        return changed ? next : prev;
      });
    });
  };

  const handleRemoveClaim = (claimId: string) => {
    const removedAt = Date.now();
    const env = { v: 1 as const, op: "remove" as const, claimId, removedAt };
    setCrdt((prev) => {
      const { next } = applyEnvelope(prev, env);
      saveLocalCrdt(next);
      return next;
    });
    void pushEnvelope(env).then((merged) => {
      if (!merged) return;
      setCrdt((prev) => {
        const { next, changed } = mergeCrdt(prev, merged);
        if (changed) saveLocalCrdt(next);
        return changed ? next : prev;
      });
    });
  };

  const selectedDesk = useMemo(
    () => DESKS.find((d) => d.id === selectedDeskId) ?? null,
    [selectedDeskId],
  );
  const selectedClaims = useMemo(
    () => (selectedDesk ? claimsByDesk.get(selectedDesk.id) ?? [] : []),
    [claimsByDesk, selectedDesk],
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F4F2ED] text-[#18191C]">
      {/* 3D / 2D Interactive Canvas */}
      <main className="h-full w-full">
        {viewMode === "3d" ? (
          <OfficeScene3D
            claimsByDesk={claimsByDesk}
            selectedDeskId={selectedDeskId}
            hoveredDeskId={hoveredDeskId}
            cameraPose={cameraPose}
            onSelectDesk={focusDesk}
            onHoverDesk={setHoveredDeskId}
          />
        ) : (
          <Blueprint2D
            claimsByDesk={claimsByDesk}
            selectedDeskId={selectedDeskId}
            hoveredDeskId={hoveredDeskId}
            onSelectDesk={focusDesk}
            onHoverDesk={setHoveredDeskId}
          />
        )}
      </main>

      {/* Ultra-minimal Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-2 px-3 pt-[calc(0.65rem+env(safe-area-inset-top))] sm:px-5 sm:pt-4">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-[#D9D4C9] bg-[#FAF9F6]/92 px-3.5 py-1.5 shadow-xs backdrop-blur-md">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D8A13B]" />
            <span className="text-sm font-extrabold tracking-tight">mutare</span>
          </div>

          <nav
            className="pointer-events-auto hidden items-center gap-1 rounded-full border border-[#D9D4C9] bg-[#FAF9F6]/92 p-1 shadow-xs backdrop-blur-md md:flex"
            aria-label="Pași"
          >
            {(
              [
                ["place", "1. Locul"],
                ["tour", "2. Tur"],
                ["dibs", "3. Dibs"],
              ] as Array<[JourneyStep, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => goStep(id)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  step === id
                    ? "bg-[#18191C] text-[#F4F2ED]"
                    : "text-[#57534E] hover:text-[#18191C]"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === "3d" ? "2d" : "3d"))}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D9D4C9] bg-[#FAF9F6]/92 px-3.5 py-1.5 text-xs font-bold text-[#18191C] shadow-xs backdrop-blur-md hover:border-[#18191C]/50"
            >
              {viewMode === "3d" ? (
                <>
                  <MapIcon className="h-3.5 w-3.5" />
                  <span>2D</span>
                </>
              ) : (
                <>
                  <Box className="h-3.5 w-3.5" />
                  <span>3D</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setRosterOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#18191C] bg-[#18191C] px-3.5 py-1.5 text-xs font-bold text-[#F4F2ED] shadow-xs hover:bg-[#2F3136]"
            >
              <Users className="h-3.5 w-3.5" />
              <span className="font-mono-num">
                {occupiedDesksCount}/{DESKS.length}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile 3-Step Bar */}
        <nav
          className="pointer-events-auto mx-auto flex w-full max-w-sm items-center gap-1 rounded-full border border-[#D9D4C9] bg-[#FAF9F6]/92 p-1 shadow-xs backdrop-blur-md md:hidden"
          aria-label="Pași mobil"
        >
          {(
            [
              ["place", "1. Locul"],
              ["tour", "2. Tur"],
              ["dibs", "3. Dibs"],
            ] as Array<[JourneyStep, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => goStep(id)}
              className={`flex-1 rounded-full py-1.5 text-xs font-bold transition ${
                step === id ? "bg-[#18191C] text-[#F4F2ED]" : "text-[#57534E]"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {/* STEP 1 OVERLAY: ONLY "Ne mutăm pe Barițiu 1" + "Începe turul 3D" */}
      {step === "place" && !selectedDesk && (
        <section
          className="pointer-events-auto fixed inset-x-3 bottom-[calc(0.9rem+env(safe-area-inset-bottom))] z-20 rounded-2xl border border-[#D9D4C9] bg-[#FAF9F6]/94 p-5 shadow-lg backdrop-blur-md md:inset-x-auto md:bottom-6 md:left-6 md:w-[360px]"
          aria-label="Start"
        >
          <h1 className="text-2xl font-extrabold tracking-tight text-[#18191C] sm:text-3xl">
            Ne mutăm pe Barițiu 1
          </h1>
          <button
            type="button"
            onClick={() => goStep("tour")}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18191C] px-4 py-3.5 text-base font-bold text-[#F4F2ED] transition hover:bg-[#2E3035]"
          >
            Începe turul 3D
            <ChevronRight className="h-5 w-5" />
          </button>
        </section>
      )}

      {/* STEP 2 OVERLAY: Zero-filler Tour Pill Bar */}
      {step === "tour" && !selectedDesk && (
        <section
          className="pointer-events-auto fixed inset-x-3 bottom-[calc(0.9rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D9D4C9] bg-[#FAF9F6]/94 p-3 shadow-lg backdrop-blur-md sm:bottom-6 sm:px-4"
          aria-label="Tur 3D"
        >
          <div className="flex flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar">
            {CAMERA_TOUR_STOPS.map((stop, idx) => (
              <button
                key={stop.id}
                type="button"
                onClick={() => selectTourStop(idx)}
                className={`rounded-full px-3.5 py-2 text-xs font-bold whitespace-nowrap transition sm:text-sm ${
                  idx === tourIndex
                    ? "bg-[#D8A13B] text-[#18191C]"
                    : "bg-[#EFECE5] text-[#4C4942] hover:text-[#18191C]"
                }`}
              >
                {stop.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => selectTourStop(tourIndex - 1)}
              className="rounded-xl border border-[#D8D3C8] bg-white p-2 text-[#18191C] hover:border-[#18191C]"
              aria-label="Înapoi"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => selectTourStop(tourIndex + 1)}
              className="rounded-xl border border-[#D8D3C8] bg-white p-2 text-[#18191C] hover:border-[#18191C]"
              aria-label="Înainte"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goStep("dibs")}
              className="inline-flex items-center gap-1 rounded-xl bg-[#18191C] px-4 py-2 text-sm font-bold text-[#F4F2ED] hover:bg-[#2F3136]"
            >
              Dibs
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3 OVERLAY: Bold Minimal Prompt Bar */}
      {step === "dibs" && !selectedDesk && (
        <section
          className="pointer-events-auto fixed inset-x-3 bottom-[calc(0.9rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-[#D9D4C9] bg-[#FAF9F6]/94 px-4 py-3 shadow-lg backdrop-blur-md sm:bottom-6"
          aria-label="Nume"
        >
          <input
            type="text"
            value={userName}
            onChange={(e) => handleUserNameChange(e.target.value)}
            placeholder="Numele tău"
            maxLength={40}
            className="w-40 shrink-0 rounded-xl border border-[#CFCAC0] bg-white px-3 py-2 text-sm font-bold text-[#18191C] placeholder:text-[#8E897F] focus:border-[#18191C] focus:outline-none sm:w-48"
          />
          <span className="text-sm font-bold text-[#4C4942]">Apasă un birou</span>
        </section>
      )}

      {/* Desk Dibs Sheet */}
      <DeskSheet
        desk={selectedDesk}
        claims={selectedClaims}
        userName={userName}
        onUserNameChange={handleUserNameChange}
        onAddClaim={handleAddClaim}
        onUpdateClaim={handleUpdateClaim}
        onRemoveClaim={handleRemoveClaim}
        onClose={() => setSelectedDeskId(null)}
      />

      {/* Full Roster Modal */}
      <TeamRosterModal
        isOpen={rosterOpen}
        claimsByDesk={claimsByDesk}
        onClose={() => setRosterOpen(false)}
        onJumpToDesk={(id) => focusDesk(id)}
      />
    </div>
  );
}

export default App;
