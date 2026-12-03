import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  ChevronRight,
  Compass,
  Expand,
  Map as MapIcon,
  MapPin,
  Tag,
  Users,
} from "lucide-react";
import {
  CAMERA_TOUR_STOPS,
  CLUSTERS,
  DESKS,
  GALLERY_PHOTOS,
  OFFICE_META,
} from "./data/officeLayout";
import {
  applyEnvelope,
  getSortedClaims,
  loadLocalCrdt,
  loadSavedName,
  makeClaimId,
  mergeCrdt,
  publishEnvelope,
  readUrlSnapshot,
  saveLocalCrdt,
  saveUserName,
  subscribeBoard,
  type DeskClaim,
  type SyncStatus,
} from "./services/dibsSync";
import { OfficeScene3D, type CameraPose } from "./components/OfficeScene3D";
import { Blueprint2D } from "./components/Blueprint2D";
import { DeskSheet } from "./components/DeskSheet";
import { TeamRosterModal } from "./components/TeamRosterModal";
import { PhotoLightbox, type LightboxPhoto } from "./components/PhotoLightbox";

type JourneyStep = "place" | "tour" | "dibs";
type ViewMode = "3d" | "2d";

export function App() {
  const [step, setStep] = useState<JourneyStep>("place");
  const [viewMode, setViewMode] = useState<ViewMode>("3d");
  const [tourIndex, setTourIndex] = useState(0);
  const [selectedDeskId, setSelectedDeskId] = useState<number | null>(null);
  const [hoveredDeskId, setHoveredDeskId] = useState<number | null>(null);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [rosterOpen, setRosterOpen] = useState(false);

  const [userName, setUserName] = useState<string>(() => loadSavedName());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("connecting");

  const [crdt, setCrdt] = useState(() => {
    const local = loadLocalCrdt();
    const urlClaims = readUrlSnapshot();
    if (urlClaims.length === 0) return local;
    const incomingMap: Record<string, DeskClaim> = {};
    for (const c of urlClaims) incomingMap[c.claimId] = c;
    return mergeCrdt(local, { claims: incomingMap, tombstones: {} }).next;
  });

  const crdtRef = useRef(crdt);
  crdtRef.current = crdt;

  const [cameraPose, setCameraPose] = useState<CameraPose>(() => ({
    position: CAMERA_TOUR_STOPS[0].position,
    target: CAMERA_TOUR_STOPS[0].target,
    stamp: 1,
  }));

  const [lightboxState, setLightboxState] = useState<{
    photos: LightboxPhoto[];
    index: number | null;
  }>({ photos: [], index: null });

  // Subscribe to real-time zero-login Nostr relay board
  useEffect(() => {
    saveLocalCrdt(crdtRef.current);
    const unsub = subscribeBoard(
      (env) => {
        setCrdt((prev) => {
          const { next, changed } = applyEnvelope(prev, env);
          if (changed) saveLocalCrdt(next);
          return next;
        });
      },
      (status) => setSyncStatus(status),
    );
    return unsub;
  }, []);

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
        position: [-8.6, 14.8, 11.8],
        target: [0.3, 0.3, -0.2],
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

  const handleAddClaim = (deskId: number, name: string, note: string) => {
    const claim: DeskClaim = {
      claimId: makeClaimId(),
      deskId,
      name,
      note: note || undefined,
      createdAt: Date.now(),
    };
    setCrdt((prev) => {
      const { next } = applyEnvelope(prev, { v: 1, op: "upsert", claim });
      saveLocalCrdt(next);
      return next;
    });
    void publishEnvelope({ v: 1, op: "upsert", claim }, `claim:${claim.claimId}`);
  };

  const handleUpdateClaim = (claim: DeskClaim, newName: string, newNote: string) => {
    const updated: DeskClaim = {
      ...claim,
      name: newName,
      note: newNote || undefined,
      createdAt: Math.max(Date.now(), claim.createdAt + 1),
    };
    setCrdt((prev) => {
      const { next } = applyEnvelope(prev, { v: 1, op: "upsert", claim: updated });
      saveLocalCrdt(next);
      return next;
    });
    void publishEnvelope({ v: 1, op: "upsert", claim: updated }, `claim:${updated.claimId}`);
  };

  const handleRemoveClaim = (claimId: string) => {
    const removedAt = Date.now();
    setCrdt((prev) => {
      const { next } = applyEnvelope(prev, { v: 1, op: "remove", claimId, removedAt });
      saveLocalCrdt(next);
      return next;
    });
    void publishEnvelope({ v: 1, op: "remove", claimId, removedAt }, `rm:${claimId}`);
  };

  const selectedDesk = useMemo(
    () => DESKS.find((d) => d.id === selectedDeskId) ?? null,
    [selectedDeskId],
  );
  const selectedClaims = useMemo(
    () => (selectedDesk ? claimsByDesk.get(selectedDesk.id) ?? [] : []),
    [claimsByDesk, selectedDesk],
  );

  const base = import.meta.env.BASE_URL;
  const activeStop = CAMERA_TOUR_STOPS[tourIndex];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F4F2ED] text-[#18191C]">
      {/* Primary Interactive Canvas (3D or 2D) */}
      <main className="h-full w-full">
        {viewMode === "3d" ? (
          <OfficeScene3D
            claimsByDesk={claimsByDesk}
            selectedDeskId={selectedDeskId}
            hoveredDeskId={hoveredDeskId}
            cameraPose={cameraPose}
            showLandmarks={showLandmarks}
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

      {/* Top Navigation & Presentation Chrome */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-2 px-3 pt-[calc(0.65rem+env(safe-area-inset-top))] sm:px-5 sm:pt-4">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2">
          {/* Brand & Status */}
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-[#D9D4C9] bg-[#FAF9F6]/92 py-1.5 pr-3 pl-3.5 shadow-xs backdrop-blur-md">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D8A13B]" />
            <span className="text-sm font-bold tracking-tight">mutare</span>
            <span className="hidden text-xs text-[#6B675F] md:inline">
              Str. George Barițiu 1 · Cluj
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-full bg-[#EFECE5] px-2 py-0.5 text-[10px] font-medium text-[#4F4C45]"
              title="Sincronizare fără cont între dispozitive"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  syncStatus === "synced"
                    ? "bg-[#3C8D58]"
                    : syncStatus === "connecting"
                      ? "bg-[#D8A13B] animate-pulse"
                      : "bg-[#9E998E]"
                }`}
              />
              {syncStatus === "synced" ? "Live" : "Sync"}
            </span>
          </div>

          {/* 3-Step Journey Switcher (Desktop centered) */}
          <nav
            className="pointer-events-auto hidden items-center gap-1 rounded-full border border-[#D9D4C9] bg-[#FAF9F6]/92 p-1 shadow-xs backdrop-blur-md md:flex"
            aria-label="Pași prezentare"
          >
            {(
              [
                ["place", "1. Locul"],
                ["tour", "2. Tur 3D"],
                ["dibs", "3. Dibs"],
              ] as Array<[JourneyStep, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => goStep(id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  step === id
                    ? "bg-[#18191C] text-[#F4F2ED]"
                    : "text-[#57534E] hover:text-[#18191C]"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Right Controls: 3D/2D + Landmarks + Roster */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            {viewMode === "3d" && (
              <button
                type="button"
                onClick={() => setShowLandmarks((v) => !v)}
                className={`hidden items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium backdrop-blur-md transition sm:inline-flex ${
                  showLandmarks
                    ? "border-[#D9D4C9] bg-[#FAF9F6]/92 text-[#18191C]"
                    : "border-[#D9D4C9]/70 bg-[#FAF9F6]/65 text-[#6B675F]"
                }`}
                title="Arată/ascunde repere (Parc, Bucătărie, Intrare)"
              >
                <Tag className="h-3.5 w-3.5" />
                Repere
              </button>
            )}

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === "3d" ? "2d" : "3d"))}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D9D4C9] bg-[#FAF9F6]/92 px-3 py-1.5 text-xs font-semibold text-[#18191C] shadow-xs backdrop-blur-md hover:border-[#18191C]/50"
            >
              {viewMode === "3d" ? (
                <>
                  <MapIcon className="h-3.5 w-3.5" />
                  <span>Plan 2D</span>
                </>
              ) : (
                <>
                  <Box className="h-3.5 w-3.5" />
                  <span>Vezi 3D</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setRosterOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#18191C] bg-[#18191C] px-3 py-1.5 text-xs font-semibold text-[#F4F2ED] shadow-xs hover:bg-[#2F3136]"
            >
              <Users className="h-3.5 w-3.5" />
              <span className="font-mono-num">
                {occupiedDesksCount}/{DESKS.length}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile 3-Step Switcher Row */}
        <nav
          className="pointer-events-auto mx-auto flex w-full max-w-sm items-center justify-between gap-1 rounded-full border border-[#D9D4C9] bg-[#FAF9F6]/92 p-1 shadow-xs backdrop-blur-md md:hidden"
          aria-label="Pași prezentare mobil"
        >
          {(
            [
              ["place", "1. Locul"],
              ["tour", "2. Tur 3D"],
              ["dibs", "3. Dibs"],
            ] as Array<[JourneyStep, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => goStep(id)}
              className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition ${
                step === id ? "bg-[#18191C] text-[#F4F2ED]" : "text-[#57534E]"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {/* STEP 1 OVERLAY: Place & Real-life Photos Presentation */}
      {step === "place" && !selectedDesk && (
        <section
          className="pointer-events-auto fixed inset-x-3 bottom-[calc(0.9rem+env(safe-area-inset-bottom))] z-20 rounded-2xl border border-[#D9D4C9] bg-[#FAF9F6]/94 p-4 shadow-lg backdrop-blur-md md:inset-x-auto md:bottom-6 md:left-6 md:w-[400px] md:p-5"
          aria-label="Prezentarea noului birou"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#18191C] sm:text-2xl">
                Ne mutăm pe Barițiu 1
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#5E5B54] sm:text-sm">
                Banca Transilvania · chiar lângă {OFFICE_META.parkName}.{" "}
                <strong className="font-semibold text-[#18191C]">18 birouri</strong> în 5 insule, cu bucătărie și espressor în dreapta intrării.
              </p>
            </div>
          </div>

          {/* Photo gallery strip */}
          <div className="mt-3.5">
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {GALLERY_PHOTOS.map((photo, idx) => (
                <button
                  key={photo.src}
                  type="button"
                  onClick={() =>
                    setLightboxState({ photos: GALLERY_PHOTOS, index: idx })
                  }
                  className="group relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-[#DDD7CB] bg-[#EAE6DC]"
                >
                  <img
                    src={`${base}${photo.src}`}
                    alt={photo.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute right-1 bottom-1 rounded-full bg-black/55 p-1 text-white">
                    <Expand className="h-2.5 w-2.5" />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <a
              href={OFFICE_META.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFCAC0] bg-white px-3 py-2 text-xs font-semibold text-[#18191C] hover:border-[#18191C]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#C44B37]" />
              Google Maps
            </a>
            <button
              type="button"
              onClick={() => goStep("tour")}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#18191C] px-4 py-2 text-xs font-semibold text-[#F4F2ED] hover:bg-[#2E3035] sm:text-sm"
            >
              Începe turul 3D
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2 OVERLAY: Guided 3D Orientation Tour */}
      {step === "tour" && !selectedDesk && (
        <section
          className="pointer-events-auto fixed inset-x-3 bottom-[calc(0.9rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-2xl rounded-2xl border border-[#D9D4C9] bg-[#FAF9F6]/94 p-3.5 shadow-lg backdrop-blur-md sm:bottom-6 sm:p-4"
          aria-label="Tur ghidat 3D"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8C6422]">
                <Compass className="h-3.5 w-3.5" />
                <span>
                  Punct {tourIndex + 1} / {CAMERA_TOUR_STOPS.length} · {activeStop.label}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#3B3934] sm:text-sm">
                {activeStop.caption}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => selectTourStop(tourIndex - 1)}
                className="rounded-lg border border-[#D8D3C8] bg-white p-1.5 text-[#18191C] hover:border-[#18191C]"
                aria-label="Unghi anterior"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => selectTourStop(tourIndex + 1)}
                className="rounded-lg border border-[#D8D3C8] bg-white p-1.5 text-[#18191C] hover:border-[#18191C]"
                aria-label="Unghi următor"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {CAMERA_TOUR_STOPS.map((stop, idx) => (
                <button
                  key={stop.id}
                  type="button"
                  onClick={() => selectTourStop(idx)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                    idx === tourIndex
                      ? "bg-[#D8A13B] text-[#18191C] font-semibold"
                      : "bg-[#EFECE5] text-[#57534E] hover:text-[#18191C]"
                  }`}
                >
                  {stop.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => goStep("dibs")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#18191C] px-3.5 py-2 text-xs font-semibold text-[#F4F2ED] hover:bg-[#2F3136]"
            >
              Alege-ți biroul
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3 OVERLAY: Quick Identity Pill + Hint (when no desk sheet covers mobile bottom) */}
      {step === "dibs" && !selectedDesk && (
        <section
          className="pointer-events-auto fixed inset-x-3 bottom-[calc(0.9rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-xl flex-col gap-2 rounded-2xl border border-[#D9D4C9] bg-[#FAF9F6]/94 p-3 shadow-lg backdrop-blur-md sm:bottom-6 sm:flex-row sm:items-center sm:justify-between sm:px-4"
          aria-label="Identitate rapidă fără cont"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <label htmlFor="quick-name" className="shrink-0 text-xs font-semibold text-[#18191C]">
              Eu sunt
            </label>
            <input
              id="quick-name"
              type="text"
              value={userName}
              onChange={(e) => handleUserNameChange(e.target.value)}
              placeholder="Scrie numele tău (fără cont)"
              maxLength={40}
              className="w-full rounded-xl border border-[#D4CFC4] bg-white px-3 py-1.5 text-xs text-[#18191C] focus:border-[#18191C] focus:outline-none sm:max-w-[200px]"
            />
          </div>
          <p className="text-[11px] text-[#646058]">
            Apasă pe orice birou (01–18). Pot da dibs mai mulți pe același loc.
          </p>
        </section>
      )}

      {/* Desk Inspector Sheet (Desktop right side / Mobile bottom drawer) */}
      <DeskSheet
        desk={selectedDesk}
        claims={selectedClaims}
        userName={userName}
        onUserNameChange={handleUserNameChange}
        onAddClaim={handleAddClaim}
        onUpdateClaim={handleUpdateClaim}
        onRemoveClaim={handleRemoveClaim}
        onClose={() => setSelectedDeskId(null)}
        onOpenPhoto={(photoPaths, idx) =>
          setLightboxState({
            photos: photoPaths.map((src, i) => ({
              src,
              title: `${selectedDesk?.clusterName ?? "Birou"} · Foto ${i + 1}`,
            })),
            index: idx,
          })
        }
      />

      {/* Full Roster & Export Modal */}
      <TeamRosterModal
        isOpen={rosterOpen}
        claimsByDesk={claimsByDesk}
        allClaims={allClaims}
        onClose={() => setRosterOpen(false)}
        onJumpToDesk={(id) => focusDesk(id)}
      />

      {/* Photo Lightbox */}
      <PhotoLightbox
        photos={lightboxState.photos}
        activeIndex={lightboxState.index}
        onClose={() => setLightboxState((s) => ({ ...s, index: null }))}
        onChangeIndex={(index) => setLightboxState((s) => ({ ...s, index }))}
      />
    </div>
  );
}

export default App;
