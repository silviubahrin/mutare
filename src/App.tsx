import { useCallback, useEffect, useMemo, useState } from "react";
import { Box, ChevronRight, Map as MapIcon, Users, X } from "lucide-react";
import {
  CAMERA_OVERVIEW,
  CAMERA_PICKING,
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

type ViewMode = "3d" | "2d";

export function App() {
  const [viewMode, setViewMode] = useState<ViewMode>("3d");
  const [showIntro, setShowIntro] = useState(true);
  const [selectedDeskId, setSelectedDeskId] = useState<number | null>(null);
  const [hoveredDeskId, setHoveredDeskId] = useState<number | null>(null);
  const [rosterOpen, setRosterOpen] = useState(false);

  const [userName, setUserName] = useState<string>(() => loadSavedName());
  const [crdt, setCrdt] = useState(() => loadLocalCrdt());

  const [cameraPose, setCameraPose] = useState<CameraPose>(() => ({
    position: CAMERA_OVERVIEW.position,
    target: CAMERA_OVERVIEW.target,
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
    setShowIntro(false);
    setSelectedDeskId(deskId);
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

  const handleStartPicking = () => {
    setShowIntro(false);
    setCameraPose({
      position: CAMERA_PICKING.position,
      target: CAMERA_PICKING.target,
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
      {/* Unobstructed 3D / 2D Interactive Space */}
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

      {/* Single Compact Top Row */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 px-3 pt-[calc(0.65rem+env(safe-area-inset-top))] sm:px-5 sm:pt-4">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-[#D9D4C9] bg-[#FAF9F6]/92 px-3.5 py-1.5 shadow-xs backdrop-blur-md">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D8A13B]" />
            <span className="text-sm font-extrabold tracking-tight">mutare</span>
          </div>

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
      </header>

      {/* Compact Closable Welcome Card with "Alege locul" & X */}
      {showIntro && !selectedDesk && (
        <section
          className="pointer-events-auto fixed bottom-[calc(0.9rem+env(safe-area-inset-bottom))] left-1/2 z-20 w-[calc(100%-1.5rem)] max-w-[280px] -translate-x-1/2 rounded-2xl border border-[#D9D4C9] bg-[#FAF9F6]/94 p-3.5 shadow-lg backdrop-blur-md sm:bottom-6 sm:left-6 sm:max-w-[300px] sm:translate-x-0 sm:p-4"
          aria-label="Bun venit"
        >
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-lg font-extrabold tracking-tight text-[#18191C] sm:text-xl">
              Ne mutăm pe Barițiu 1
            </h1>
            <button
              type="button"
              onClick={() => setShowIntro(false)}
              className="-mt-0.5 -mr-0.5 rounded-full p-1 text-[#6B675F] hover:bg-[#ECE8DF] hover:text-[#18191C]"
              aria-label="Închide"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleStartPicking}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#18191C] px-3.5 py-2 text-xs font-bold text-[#F4F2ED] transition hover:bg-[#2E3035] sm:text-sm"
          >
            Alege locul
            <ChevronRight className="h-4 w-4" />
          </button>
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
