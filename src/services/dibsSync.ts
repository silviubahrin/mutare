export interface DeskClaim {
  claimId: string;
  deskId: number;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface CrdtState {
  claims: Record<string, DeskClaim>;
  tombstones: Record<string, number>;
}

export interface SyncEnvelope {
  v: 1;
  op: "upsert" | "remove" | "snapshot";
  claim?: DeskClaim;
  claimId?: string;
  removedAt?: number;
  claims?: Record<string, DeskClaim>;
  tombstones?: Record<string, number>;
}

const STORAGE_STATE_KEY = "mutare_dibs_crdt_v2";
const STORAGE_NAME_KEY = "mutare_user_name_v2";
const API_ENDPOINT =
  typeof window !== "undefined" && window.location.hostname.endsWith(".vercel.app")
    ? "/api/dibs"
    : "https://mutare-birou.vercel.app/api/dibs";

export function emptyState(): CrdtState {
  return { claims: {}, tombstones: {} };
}

export function loadSavedName(): string {
  try {
    return localStorage.getItem(STORAGE_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveUserName(name: string): void {
  try {
    localStorage.setItem(STORAGE_NAME_KEY, name.trim());
  } catch {
    // ignore
  }
}

export function loadLocalCrdt(): CrdtState {
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<CrdtState>;
    return {
      claims: parsed.claims ?? {},
      tombstones: parsed.tombstones ?? {},
    };
  } catch {
    return emptyState();
  }
}

export function saveLocalCrdt(state: CrdtState): void {
  try {
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function mergeCrdt(base: CrdtState, incoming: CrdtState): { next: CrdtState; changed: boolean } {
  let changed = false;
  const claims: Record<string, DeskClaim> = { ...base.claims };
  const tombstones: Record<string, number> = { ...base.tombstones };

  for (const [id, rmAt] of Object.entries(incoming.tombstones ?? {})) {
    if (!tombstones[id] || rmAt > tombstones[id]) {
      tombstones[id] = rmAt;
      changed = true;
    }
    const existing = claims[id];
    const exTs = existing ? (existing.updatedAt ?? existing.createdAt) : 0;
    if (existing && exTs <= tombstones[id]) {
      delete claims[id];
      changed = true;
    }
  }

  for (const [id, claim] of Object.entries(incoming.claims ?? {})) {
    const deadAt = tombstones[id] ?? 0;
    const ts = claim.updatedAt ?? claim.createdAt;
    if (ts <= deadAt) continue;
    const existing = claims[id];
    const exTs = existing ? (existing.updatedAt ?? existing.createdAt) : 0;
    if (!existing || ts > exTs) {
      claims[id] = {
        ...claim,
        updatedAt: ts,
      };
      changed = true;
    }
  }

  return { next: { claims, tombstones }, changed };
}

export function applyEnvelope(state: CrdtState, env: SyncEnvelope): { next: CrdtState; changed: boolean } {
  if (env.v !== 1) return { next: state, changed: false };
  if (env.op === "upsert" && env.claim) {
    return mergeCrdt(state, {
      claims: { [env.claim.claimId]: env.claim },
      tombstones: {},
    });
  }
  if (env.op === "remove" && env.claimId && env.removedAt) {
    return mergeCrdt(state, {
      claims: {},
      tombstones: { [env.claimId]: env.removedAt },
    });
  }
  if (env.op === "snapshot") {
    return mergeCrdt(state, {
      claims: env.claims ?? {},
      tombstones: env.tombstones ?? {},
    });
  }
  return { next: state, changed: false };
}

export function getSortedClaims(state: CrdtState): DeskClaim[] {
  return Object.values(state.claims).sort((a, b) => a.createdAt - b.createdAt);
}

export function makeClaimId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().slice(0, 12);
  }
  return Math.random().toString(36).slice(2, 14);
}

export async function fetchRemoteState(): Promise<CrdtState | null> {
  try {
    const res = await fetch(API_ENDPOINT, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<CrdtState>;
    return {
      claims: data.claims ?? {},
      tombstones: data.tombstones ?? {},
    };
  } catch {
    return null;
  }
}

export async function pushEnvelope(env: SyncEnvelope): Promise<CrdtState | null> {
  try {
    const res = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(env),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<CrdtState>;
    return {
      claims: data.claims ?? {},
      tombstones: data.tombstones ?? {},
    };
  } catch {
    return null;
  }
}
