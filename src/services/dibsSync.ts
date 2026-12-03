import { finalizeEvent, getPublicKey, SimplePool } from "nostr-tools";
import { sha256 } from "@noble/hashes/sha2.js";

export interface DeskClaim {
  claimId: string;
  deskId: number;
  name: string;
  note?: string;
  createdAt: number;
}

interface CrdtState {
  claims: Record<string, DeskClaim>;
  tombstones: Record<string, number>;
}

interface SyncEnvelope {
  v: 1;
  op: "upsert" | "remove" | "snapshot";
  claim?: DeskClaim;
  claimId?: string;
  removedAt?: number;
  claims?: Record<string, DeskClaim>;
  tombstones?: Record<string, number>;
}

export type SyncStatus = "local" | "connecting" | "synced" | "offline";

const ROOM_TAG = "mutare-baritiu-1-cluj-2026-v1";
const NOSTR_KIND = 30078;
const STORAGE_STATE_KEY = "mutare_dibs_crdt_v1";
const STORAGE_NAME_KEY = "mutare_user_name_v1";

const RELAYS = [
  "wss://nos.lol",
  "wss://relay.damus.io",
  "wss://relay.primal.net",
];

// Shared public room keypair derived deterministically from room identifier (zero-login team board)
const APP_SECRET_BYTES = sha256(new TextEncoder().encode(`public-team-board:${ROOM_TAG}`));
const APP_PUBKEY = getPublicKey(APP_SECRET_BYTES);

const pool = new SimplePool();

function emptyState(): CrdtState {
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
    // ignore storage errors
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
    // ignore storage errors
  }
}

export function mergeCrdt(base: CrdtState, incoming: CrdtState): { next: CrdtState; changed: boolean } {
  let changed = false;
  const claims: Record<string, DeskClaim> = { ...base.claims };
  const tombstones: Record<string, number> = { ...base.tombstones };

  for (const [id, rmAt] of Object.entries(incoming.tombstones)) {
    if (!tombstones[id] || rmAt > tombstones[id]) {
      tombstones[id] = rmAt;
      changed = true;
    }
    if (claims[id] && claims[id].createdAt <= tombstones[id]) {
      delete claims[id];
      changed = true;
    }
  }

  for (const [id, claim] of Object.entries(incoming.claims)) {
    const deadAt = tombstones[id] ?? 0;
    if (claim.createdAt <= deadAt) continue;
    const existing = claims[id];
    if (!existing || claim.createdAt > existing.createdAt) {
      claims[id] = claim;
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

export function encodeShareUrl(claims: DeskClaim[]): string {
  const compact = claims.map((c) => [c.claimId, c.deskId, c.name, c.note ?? "", c.createdAt]);
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  const b64 = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const url = new URL(window.location.href);
  url.searchParams.set("s", b64);
  return url.toString();
}

export function readUrlSnapshot(): DeskClaim[] {
  try {
    const param = new URL(window.location.href).searchParams.get("s");
    if (!param) return [];
    const padded = param.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((param.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Array<
      [string, number, string, string, number]
    >;
    return parsed
      .filter((row) => Array.isArray(row) && typeof row[0] === "string" && typeof row[1] === "number" && typeof row[2] === "string")
      .map(([claimId, deskId, name, note, createdAt]) => ({
        claimId,
        deskId,
        name,
        note: note || undefined,
        createdAt: createdAt || Date.now(),
      }));
  } catch {
    return [];
  }
}

export async function publishEnvelope(env: SyncEnvelope, dTagSuffix: string): Promise<boolean> {
  try {
    const event = finalizeEvent(
      {
        kind: NOSTR_KIND,
        created_at: Math.floor(Date.now() / 1000),
        tags: [
          ["d", `${ROOM_TAG}:${dTagSuffix}`],
          ["t", ROOM_TAG],
        ],
        content: JSON.stringify(env),
      },
      APP_SECRET_BYTES,
    );
    const pubs = pool.publish(RELAYS, event);
    await Promise.any(pubs);
    return true;
  } catch {
    return false;
  }
}

export function subscribeBoard(
  onEnvelope: (env: SyncEnvelope) => void,
  onStatus: (status: SyncStatus) => void,
): () => void {
  onStatus("connecting");
  let closed = false;
  let receivedAny = false;

  const sub = pool.subscribeMany(
    RELAYS,
    {
      kinds: [NOSTR_KIND],
      authors: [APP_PUBKEY],
      "#t": [ROOM_TAG],
      limit: 250,
    },
    {
      onevent(ev) {
        if (closed) return;
        receivedAny = true;
        onStatus("synced");
        try {
          const parsed = JSON.parse(ev.content) as SyncEnvelope;
          onEnvelope(parsed);
        } catch {
          // ignore malformed event
        }
      },
      oneose() {
        if (closed) return;
        onStatus("synced");
      },
    },
  );

  const fallbackTimer = window.setTimeout(() => {
    if (!closed && !receivedAny) {
      onStatus("synced");
    }
  }, 2600);

  return () => {
    closed = true;
    window.clearTimeout(fallbackTimer);
    try {
      sub.close();
    } catch {
      // ignore close errors
    }
  };
}
