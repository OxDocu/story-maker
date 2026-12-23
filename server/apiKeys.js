// API key Gemini/Groq yang diisi lewat Pengaturan API di app.
// Disimpan lokal di server/data/api-keys.json (gitignored, jangan commit).
// Endpoint status hanya mengembalikan boolean + samaran, tidak pernah key utuh.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const dataDir = fileURLToPath(new URL("./data/", import.meta.url));
const keysFile = fileURLToPath(new URL("./data/api-keys.json", import.meta.url));

async function readStoredKeys() {
  try {
    const parsed = JSON.parse(await readFile(keysFile, "utf8"));
    return {
      gemini: typeof parsed.gemini === "string" ? parsed.gemini.trim() : "",
      groq: typeof parsed.groq === "string" ? parsed.groq.trim() : "",
    };
  } catch {
    return { gemini: "", groq: "" };
  }
}

// Key tersimpan dari app didahulukan, env jadi cadangan.
export async function getApiKeys() {
  const stored = await readStoredKeys();
  return {
    gemini: stored.gemini || process.env.GEMINI_API_KEY || "",
    groq: stored.groq || process.env.GROQ_API_KEY || "",
  };
}

function mask(key) {
  if (!key) return "";
  return key.length > 4 ? `••••${key.slice(-4)}` : "••••";
}

export async function getApiKeyStatus() {
  const keys = await getApiKeys();
  return {
    gemini: { saved: Boolean(keys.gemini), masked: mask(keys.gemini) },
    groq: { saved: Boolean(keys.groq), masked: mask(keys.groq) },
  };
}

// updates: { gemini?: string|null, groq?: string|null }
// string = simpan key baru, "" atau null = hapus, undefined = tidak diubah.
export async function saveApiKeys(updates = {}) {
  const stored = await readStoredKeys();
  for (const name of ["gemini", "groq"]) {
    if (updates[name] === undefined) continue;
    if (typeof updates[name] !== "string" && updates[name] !== null) {
      throw new Error(`Field "${name}" harus berupa string.`);
    }
    stored[name] = String(updates[name] || "").trim().slice(0, 512);
  }
  await mkdir(dataDir, { recursive: true });
  await writeFile(keysFile, `${JSON.stringify(stored, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  return getApiKeyStatus();
}
