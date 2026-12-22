import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { filterProductHighlights } from "./filterProductHighlights.js";
import { getScenesByDuration } from "./templates/sceneTemplates.js";

const app = express();
const port = process.env.PORT ?? 3001;
const dataFile = fileURLToPath(new URL("./data/stories.json", import.meta.url));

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

async function readStories() {
  const contents = await readFile(dataFile, "utf8");
  const stories = JSON.parse(contents);
  if (!Array.isArray(stories)) {
    throw new Error("Format server/data/stories.json harus berupa array.");
  }
  return stories;
}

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
    const sceneData = getScenesByDuration(duration, sceneProductData);
    const story = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      duration: String(duration),
      input,
      productHighlights,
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
    await writeFile(dataFile, `${JSON.stringify(stories, null, 2)}\n`, "utf8");

    response.status(201).json(story);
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
