const REPO = "silviubahrin/mutare";
const FILE_PATH = "dibs-state.json";
const BRANCH = "data";

function mergeCrdt(base, incoming) {
  const claims = { ...(base?.claims ?? {}) };
  const tombstones = { ...(base?.tombstones ?? {}) };

  for (const [id, rmAt] of Object.entries(incoming?.tombstones ?? {})) {
    if (typeof rmAt !== "number") continue;
    if (!tombstones[id] || rmAt > tombstones[id]) {
      tombstones[id] = rmAt;
    }
    const existing = claims[id];
    const exTs = existing ? (existing.updatedAt ?? existing.createdAt ?? 0) : 0;
    if (existing && exTs <= tombstones[id]) {
      delete claims[id];
    }
  }

  for (const [id, claim] of Object.entries(incoming?.claims ?? {})) {
    if (!claim || typeof claim.name !== "string" || typeof claim.deskId !== "number") continue;
    const deadAt = tombstones[id] ?? 0;
    const ts = claim.updatedAt ?? claim.createdAt ?? 0;
    if (ts <= deadAt) continue;
    const existing = claims[id];
    const exTs = existing ? (existing.updatedAt ?? existing.createdAt ?? 0) : 0;
    if (!existing || ts >= exTs) {
      claims[id] = {
        claimId: id,
        deskId: claim.deskId,
        name: claim.name.trim().slice(0, 40),
        createdAt: claim.createdAt ?? ts,
        updatedAt: ts,
      };
    }
  }

  return { claims, tombstones };
}

function applyEnvelope(state, env) {
  if (!env || env.v !== 1) return state;
  if (env.op === "upsert" && env.claim && env.claim.claimId) {
    return mergeCrdt(state, { claims: { [env.claim.claimId]: env.claim }, tombstones: {} });
  }
  if (env.op === "remove" && env.claimId && typeof env.removedAt === "number") {
    return mergeCrdt(state, { claims: {}, tombstones: { [env.claimId]: env.removedAt } });
  }
  if (env.op === "snapshot") {
    return mergeCrdt(state, { claims: env.claims ?? {}, tombstones: env.tombstones ?? {} });
  }
  return state;
}

async function readRemoteState(token) {
  const url = `https://api.github.com/repos/${REPO}/contents/${FILE_PATH}?ref=${BRANCH}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Cache-Control": "no-cache",
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub GET ${res.status}: ${await res.text()}`);
  }
  const json = await res.json();
  const decoded = Buffer.from(json.content, "base64").toString("utf8");
  return { sha: json.sha, state: JSON.parse(decoded) };
}

async function writeRemoteState(token, state, sha) {
  const url = `https://api.github.com/repos/${REPO}/contents/${FILE_PATH}`;
  const content = Buffer.from(`${JSON.stringify(state, null, 2)}\n`, "utf8").toString("base64");
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({
      message: `sync: update dibs (${Object.keys(state.claims).length})`,
      content,
      sha,
      branch: BRANCH,
    }),
  });
  return res;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const token = process.env.GH_DATA_TOKEN;
  if (!token) {
    return res.status(500).json({ error: "Missing GH_DATA_TOKEN" });
  }

  try {
    if (req.method === "GET") {
      const { state } = await readRemoteState(token);
      return res.status(200).json(state);
    }

    if (req.method === "POST") {
      const payload = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      for (let attempt = 0; attempt < 4; attempt++) {
        const { sha, state } = await readRemoteState(token);
        const merged = applyEnvelope(state, payload);
        const putRes = await writeRemoteState(token, merged, sha);
        if (putRes.ok) {
          return res.status(200).json(merged);
        }
        if (putRes.status !== 409) {
          throw new Error(`GitHub PUT ${putRes.status}: ${await putRes.text()}`);
        }
      }
      return res.status(409).json({ error: "Conflict retry exhausted" });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Server error" });
  }
}
