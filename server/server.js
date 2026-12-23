import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { filterProductHighlights } from "./filterProductHighlights.js";
import { getScenesByDuration, getStageAllocations } from "./templates/sceneTemplates.js";
import {
  analyzeTranscript,
  applyTemplateToScenes,
  compareWithSceneTemplate,
  durationBucket,
  medianTemplate,
  normalizeSegments,
} from "./analysis.js";
import { getApiKeyStatus, saveApiKeys } from "./apiKeys.js";

const app = express();
const port = process.env.PORT ?? 3001;
const dataDir = fileURLToPath(new URL("./data/", import.meta.url));
const dataFile = fileURLToPath(new URL("./data/stories.json", import.meta.url));
const analysesFile = fileURLToPath(new URL("./data/analyses.json", import.meta.url));

app.use(cors());
app.use(express.json());

const requiredFields = [
  "productName",
  "problem",
  "environment",
  "mood",
  "character",
  "productMaterials",
];
const durationOptions = ["15 detik", "30 detik", "60 detik", "1-3 menit"];

function validateInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Request body harus berupa object JSON.";
  }

  for (const field of requiredFields) {
    if (typeof input[field] !== "string" || !input[field].trim()) {
      return `Field "${field}" wajib diisi.`;
    }
  }

  if (input.productKeyPoints !== undefined && typeof input.productKeyPoints !== "string") {
    return 'Field "productKeyPoints" harus berupa string.';
  }

  const duration = input.duration ?? "30 detik";
  const durationSeconds =
    typeof duration === "number"
      ? duration
      : durationOptions.includes(duration)
        ? null
        : /^\d+$/.test(duration)
          ? Number(duration)
          : NaN;

  if (
    (typeof duration !== "string" && typeof duration !== "number") ||
    (durationSeconds !== null &&
      (!Number.isInteger(durationSeconds) || durationSeconds < 6 || durationSeconds > 180))
  ) {
    return 'Field "duration" harus berupa opsi durasi yang tersedia atau angka detik antara 6 dan 180.';
  }

  return null;
}

// Folder/file data dibuat otomatis: clone baru tidak lagi error hanya
// karena server/data belum ada. File rusak dipindah jadi cadangan
// *.corrupt-<waktu> (tidak dihapus) lalu mulai dari array kosong.
async function readJsonArray(file) {
  await mkdir(dataDir, { recursive: true });
  let contents;
  try {
    contents = await readFile(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      await writeFile(file, "[]\n", "utf8");
      return [];
    }
    throw error;
  }
  try {
    const parsed = JSON.parse(contents);
    if (!Array.isArray(parsed)) throw new Error("bukan array");
    return parsed;
  } catch {
    const backup = `${file}.corrupt-${Date.now()}`;
    await rename(file, backup);
    console.warn(`File data rusak, dipindah ke ${backup}; mulai dari kosong.`);
    await writeFile(file, "[]\n", "utf8");
    return [];
  }
}

async function writeJsonArray(file, items) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(file, `${JSON.stringify(items, null, 2)}\n`, "utf8");
}

const readStories = () => readJsonArray(dataFile);
const readAnalyses = () => readJsonArray(analysesFile);

app.get("/api/stories", async (_request, response, next) => {
  try {
    response.json(await readStories());
  } catch (error) {
    next(error);
  }
});

app.post("/api/generate-story", async (request, response, next) => {
  const validationError = validateInput(request.body);
  if (validationError) {
    return response.status(400).json({ error: validationError });
  }

  const duration = request.body.duration ?? "30 detik";
  const input = Object.fromEntries(
    requiredFields.map((field) => [field, request.body[field].trim()]),
  );
  input.duration = String(duration);
  input.productKeyPoints = request.body.productKeyPoints?.trim() || "";

  try {
    const productHighlights = filterProductHighlights(
      input.productKeyPoints
        ? `${input.productKeyPoints}\n${input.productMaterials}`
        : input.productMaterials,
      input.problem,
    );
    const sceneProductData = {
      productName: input.productName,
      problem: input.problem,
      environment: input.environment,
      mood: input.mood,
      character: input.character,
      productHighlights,
    };
    let sceneData = getScenesByDuration(duration, sceneProductData);
    let appliedAnalysisTemplate = null;
    if (request.body.analysisTemplate?.segments) {
      const { totalSeconds } = getStageAllocations(duration);
      sceneData = applyTemplateToScenes(
        sceneData,
        request.body.analysisTemplate.segments,
        totalSeconds,
      );
      appliedAnalysisTemplate = {
        category: request.body.analysisTemplate.category ?? null,
        bucket: request.body.analysisTemplate.bucket ?? null,
        count: request.body.analysisTemplate.count ?? null,
        segments: request.body.analysisTemplate.segments,
      };
    }
    const story = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      duration: String(duration),
      input,
      productHighlights,
      appliedAnalysisTemplate,
      scenes: sceneData.map((scene) => ({
        id: randomUUID(),
        ...scene,
        imageUrl: `https://placehold.co/800x1000?text=${encodeURIComponent(
          scene.stage.toUpperCase(),
        )}`,
      })),
    };

    const stories = await readStories();
    stories.push(story);
    await writeJsonArray(dataFile, stories);

    response.status(201).json(story);
  } catch (error) {
    next(error);
  }
});


// ---- Pengaturan API key (Gemini/Groq) ----
// Status hanya boolean + samaran; key utuh tidak pernah dikirim ke client.

app.get("/api/settings/api-keys", async (_request, response, next) => {
  try {
    response.json(await getApiKeyStatus());
  } catch (error) {
    next(error);
  }
});

app.put("/api/settings/api-keys", async (request, response, next) => {
  try {
    const body = request.body || {};
    response.json(await saveApiKeys({ gemini: body.gemini, groq: body.groq }));
  } catch (error) {
    if (/harus berupa string/.test(error.message)) {
      return response.status(400).json({ error: error.message });
    }
    next(error);
  }
});

// ---- Modul Analisa Video Viral ----

app.get("/api/analyses", async (_request, response, next) => {
  try {
    response.json(await readAnalyses());
  } catch (error) {
    next(error);
  }
});

app.post("/api/analyses", async (request, response, next) => {
  const body = request.body || {};
  if (typeof body.transcript !== "string" || !body.transcript.trim()) {
    return response.status(400).json({ error: 'Field "transcript" wajib diisi.' });
  }
  const durationSeconds = Number(body.durationSeconds) || 0;
  if (durationSeconds < 0 || durationSeconds > 3600) {
    return response.status(400).json({ error: 'Field "durationSeconds" harus antara 0 dan 3600.' });
  }
  try {
    const result = await analyzeTranscript(body.transcript, {
      format: ["auto", "srt", "vtt", "teks"].includes(body.format) ? body.format : "auto",
      durationSeconds,
      useAi: body.useAi === true,
    });
    const analysis = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      title: String(body.title || "Video tanpa judul").slice(0, 160),
      platform: String(body.platform || "").slice(0, 40),
      category: String(body.category || "").slice(0, 60),
      views: Number(body.views) || null,
      url: String(body.url || "").slice(0, 500),
      durationSeconds: result.durationSeconds,
      bucket: durationBucket(result.durationSeconds),
      format: result.format,
      estimatedTiming: result.estimatedTiming,
      method: result.method,
      warning: result.warning,
      cues: result.cues,
      segments: result.segments,
    };
    const analyses = await readAnalyses();
    analyses.push(analysis);
    await writeJsonArray(analysesFile, analyses);
    response.status(201).json(analysis);
  } catch (error) {
    if (/Transkrip|Format SRT/.test(error.message)) {
      return response.status(400).json({ error: error.message });
    }
    next(error);
  }
});

app.put("/api/analyses/:id/segments", async (request, response, next) => {
  try {
    const analyses = await readAnalyses();
    const analysis = analyses.find((item) => item.id === request.params.id);
    if (!analysis) return response.status(404).json({ error: "Analisa tidak ditemukan." });
    try {
      analysis.segments = normalizeSegments(request.body?.segments, analysis.durationSeconds).map(
        (segment, index) => ({ ...segment, text: segment.text || analysis.segments[index]?.text || "" }),
      );
    } catch (error) {
      return response.status(400).json({ error: error.message });
    }
    analysis.method = "edit-manual";
    await writeJsonArray(analysesFile, analyses);
    response.json(analysis);
  } catch (error) {
    next(error);
  }
});

app.delete("/api/analyses/:id", async (request, response, next) => {
  try {
    const analyses = await readAnalyses();
    const remaining = analyses.filter((item) => item.id !== request.params.id);
    if (remaining.length === analyses.length) {
      return response.status(404).json({ error: "Analisa tidak ditemukan." });
    }
    await writeJsonArray(analysesFile, remaining);
    response.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.get("/api/analysis-template", async (request, response, next) => {
  try {
    const analyses = await readAnalyses();
    const template = medianTemplate(analyses, {
      category: String(request.query.category || ""),
      bucket: String(request.query.bucket || ""),
    });
    const duration = request.query.duration || "30 detik";
    let comparison = null;
    try {
      const { allocations, totalSeconds } = getStageAllocations(
        /^\d+$/.test(String(duration)) ? Number(duration) : duration,
      );
      comparison = { duration, totalSeconds, rows: compareWithSceneTemplate(template, allocations) };
    } catch {
      comparison = null;
    }
    response.json({ template, comparison });
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ error: "Terjadi kesalahan saat memproses request." });
});

app.listen(port, () => {
  console.log(`Affiliate Story Maker API berjalan di http://localhost:${port}`);
});
