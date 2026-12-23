// Modul Analisa Video Viral: parse transkrip, segmentasi struktur,
// template median, dan perbandingan dengan sceneTemplates.
// Segmentasi bawaan memakai aturan kata kunci + prior posisi (estimasi,
// dilabeli jujur di hasil). AI (Gemini/Groq) opsional bila API key diatur
// lewat Pengaturan API di app atau env server.
import { getApiKeys } from "./apiKeys.js";

export const SEGMENT_STAGES = [
  { stage: "hook", label: "Hook" },
  { stage: "masalah", label: "Masalah" },
  { stage: "produk", label: "Produk" },
  { stage: "bukti", label: "Bukti" },
  { stage: "cta", label: "CTA" },
];

const STAGE_KEYWORDS = {
  hook: [
    "stop", "jangan", "pernah", "kenapa", "rahasia", "ternyata", "gila",
    "wajib", "cuma", "hati-hati", "awas", "dengar", "lihat ini", "ternyata",
    "masih", "kapan", "siapa", "gimana", "bagaimana", "?", "viral",
  ],
  masalah: [
    "masalah", "ribet", "capek", "susah", "kotor", "berantakan", "pegal",
    "sakit", "gagal", "lama", "boros", "rusak", "bau", "lengket", "nyebar",
    "makin", "parah", "ganggu", "kesal", "sebel", "repot", "sulit", "berat",
    "berisik", "panas", "bocor", "jatuh", "hilang", "lupa", "telat",
  ],
  produk: [
    "produk", "ini dia", "kenalin", "kenalkan", "pakai", "gunakan", "fitur",
    "dilengkapi", "bahan", "ukuran", "solusi", "solusinya", "coba ini",
    "namanya", "dirancang", "dibuat", "warna", "model", "varian", "garansi",
    "original", "premium", "praktis", "lipat", "otomatis",
  ],
  bukti: [
    "hasil", "terbukti", "sebelum", "sesudah", "lihat", "rating", "terjual",
    "review", "testimoni", "bedanya", "bersih", "rapi", "awet", "balik",
    "berubah", "langsung", "detik", "menit", "bukti", "nyata", "kelihatan",
    "lebih", "tanpa", "nggak perlu", "tidak perlu",
  ],
  cta: [
    "klik", "cek", "keranjang", "link", "bio", "beli", "order", "checkout",
    "buruan", "stok", "jangan sampai", "follow", "komen", "promo", "diskon",
    "gratis ongkir", "sekarang", "kiri bawah", "linknya", "link-nya",
  ],
};

// Posisi tengah yang diharapkan tiap segmen (fraksi durasi), prior lembut.
const STAGE_CENTER = { hook: 0.05, masalah: 0.25, produk: 0.5, bukti: 0.75, cta: 0.92 };

function round1(value) {
  return Math.round(value * 10) / 10;
}

export function parseTimestamp(value) {
  const cleaned = String(value).trim().replace(",", ".");
  const parts = cleaned.split(":").map(Number);
  if (parts.some((part) => Number.isNaN(part))) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return null;
}

function stripTags(text) {
  return text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function parseTimedBlocks(text) {
  const cues = [];
  const blocks = text.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    const timingIndex = lines.findIndex((line) => line.includes("-->"));
    if (timingIndex === -1) continue;
    const [startRaw, endRaw] = lines[timingIndex].split("-->").map((part) => part.trim().split(/\s+/)[0]);
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw);
    const cueText = stripTags(lines.slice(timingIndex + 1).join(" "));
    if (start === null || end === null || !cueText) continue;
    cues.push({ start: round1(start), end: round1(Math.max(end, start + 0.1)), text: cueText });
  }
  return cues;
}

function parsePlainText(text, durationSeconds) {
  const lines = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  // Baris dengan penanda waktu di depan: [00:03] teks / 00:03 teks / 0:03 - teks
  const timed = [];
  for (const line of lines) {
    const match = line.match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?)\]?\s*[-–—:]?\s*(.+)$/);
    if (match) {
      const start = parseTimestamp(match[1]);
      if (start !== null && match[2].trim()) {
        timed.push({ start: round1(start), text: match[2].trim() });
      }
    }
  }
  if (timed.length >= Math.max(2, lines.length / 2)) {
    return timed.map((cue, index) => ({
      ...cue,
      end: round1(
        index + 1 < timed.length
          ? timed[index + 1].start
          : Math.max(cue.start + 1, durationSeconds || cue.start + 2),
      ),
    }));
  }

  // Tanpa timestamp: pecah per kalimat, bagi waktu sebanding jumlah kata.
  const sentences = lines
    .join(" ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const units = sentences.length > 1 ? sentences : lines;
  const wordCounts = units.map((unit) => Math.max(1, unit.split(/\s+/).length));
  const totalWords = wordCounts.reduce((sum, count) => sum + count, 0);
  const totalDuration = durationSeconds > 0 ? durationSeconds : Math.max(5, totalWords / 2.5);
  let cursor = 0;
  return units.map((unit, index) => {
    const span = (totalDuration * wordCounts[index]) / totalWords;
    const cue = { start: round1(cursor), end: round1(cursor + span), text: unit };
    cursor += span;
    return cue;
  });
}

export function parseTranscript(transcript, { format = "auto", durationSeconds = 0 } = {}) {
  const text = String(transcript || "").trim();
  if (!text) throw new Error("Transkrip kosong.");
  const looksTimed = text.includes("-->");
  const isVtt = /^WEBVTT/i.test(text);
  let cues;
  let detectedFormat;
  let estimatedTiming = false;
  if (format === "srt" || format === "vtt" || (format === "auto" && looksTimed)) {
    cues = parseTimedBlocks(text);
    detectedFormat = isVtt || format === "vtt" ? "vtt" : "srt";
    if (!cues.length) throw new Error("Format SRT/WebVTT tidak terbaca: tidak ada baris waktu yang valid.");
  } else {
    cues = parsePlainText(text, durationSeconds);
    detectedFormat = "teks";
    estimatedTiming = !/^\[?\d{1,2}:\d{2}/m.test(text);
    if (!cues.length) throw new Error("Transkrip tidak terbaca.");
  }
  cues.sort((a, b) => a.start - b.start);
  return { cues, format: detectedFormat, estimatedTiming };
}

function cueStageScore(cue, stage, totalDuration) {
  const lower = ` ${cue.text.toLowerCase()} `;
  let score = 0;
  for (const keyword of STAGE_KEYWORDS[stage]) {
    if (lower.includes(keyword)) score += keyword.includes(" ") ? 2 : 1;
  }
  const center = totalDuration > 0 ? (cue.start + cue.end) / 2 / totalDuration : 0;
  const distance = Math.abs(center - STAGE_CENTER[stage]);
  score += Math.max(0, 1.5 - distance * 3);
  return score;
}

// Segmentasi berurutan: tiap cue masuk satu segmen, urutan segmen tidak
// mundur, dan (bila cue cukup) kelima segmen terisi. DP sederhana.
export function segmentByRules(cues, totalDuration) {
  const stageIds = SEGMENT_STAGES.map(({ stage }) => stage);
  const n = cues.length;
  const requireAll = n >= stageIds.length;
  const scores = cues.map((cue) => stageIds.map((stage) => cueStageScore(cue, stage, totalDuration)));

  // dp[i][s] = skor terbaik memproses cue ke-i..akhir mulai dari segmen s.
  const dp = Array.from({ length: n + 1 }, () => new Array(stageIds.length).fill(-Infinity));
  const choice = Array.from({ length: n }, () => new Array(stageIds.length).fill(0));
  for (let s = 0; s < stageIds.length; s += 1) {
    dp[n][s] = requireAll && s < stageIds.length - 1 ? -Infinity : 0;
  }
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let s = stageIds.length - 1; s >= 0; s -= 1) {
      // Tetap di segmen s.
      let best = scores[i][s] + dp[i + 1][s];
      let move = 0;
      // Pindah ke segmen berikutnya (cue ini jadi cue pertama segmen s+1),
      // hanya bila sisa cue cukup untuk mengisi segmen sisanya.
      if (s + 1 < stageIds.length) {
        const remainingStages = stageIds.length - (s + 1);
        if (!requireAll || n - i >= remainingStages) {
          const candidate = scores[i][s + 1] + dp[i + 1][s + 1];
          if (candidate > best) {
            best = candidate;
            move = 1;
          }
        }
      }
      // Segmen awal tidak boleh dilompati begitu saja bila requireAll:
      // cue pertama selalu hook (s=0, i=0 ditangani pemanggil), dan pindah
      // hanya satu segmen per cue menjaga kelimanya terisi.
      dp[i][s] = best;
      choice[i][s] = move;
    }
  }

  const assignment = new Array(n).fill(0);
  let stage = 0;
  for (let i = 0; i < n; i += 1) {
    if (i > 0 && choice[i][stage] === 1 && stage < stageIds.length - 1) stage += 1;
    assignment[i] = stage;
  }
  return assignment;
}

export function buildSegments(cues, assignment, totalDuration) {
  const duration = totalDuration > 0 ? totalDuration : cues[cues.length - 1].end;
  return SEGMENT_STAGES.map(({ stage, label }, stageIndex) => {
    const stageCues = cues.filter((_, index) => assignment[index] === stageIndex);
    if (!stageCues.length) {
      return { stage, label, start: null, end: null, duration: 0, percent: 0, text: "", cueCount: 0 };
    }
    const start = stageIndex === 0 ? 0 : stageCues[0].start;
    const end = stageIndex === SEGMENT_STAGES.length - 1 ? duration : stageCues[stageCues.length - 1].end;
    const segmentDuration = Math.max(0, round1(end - start));
    return {
      stage,
      label,
      start: round1(start),
      end: round1(end),
      duration: segmentDuration,
      percent: duration > 0 ? round1((segmentDuration / duration) * 100) : 0,
      text: stageCues.map((cue) => cue.text).join(" ").slice(0, 280),
      cueCount: stageCues.length,
    };
  });
}

export function normalizeSegments(inputSegments, totalDuration) {
  if (!Array.isArray(inputSegments) || inputSegments.length !== SEGMENT_STAGES.length) {
    throw new Error(`Segmen harus berisi ${SEGMENT_STAGES.length} bagian (Hook, Masalah, Produk, Bukti, CTA).`);
  }
  let previousEnd = 0;
  return SEGMENT_STAGES.map(({ stage, label }, index) => {
    const raw = inputSegments[index] || {};
    if (raw.stage && raw.stage !== stage) {
      throw new Error(`Urutan segmen harus Hook, Masalah, Produk, Bukti, CTA.`);
    }
    const start = index === 0 ? 0 : Number(raw.start);
    const end = index === SEGMENT_STAGES.length - 1 ? totalDuration : Number(raw.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      throw new Error(`Segmen ${label}: waktu selesai harus lebih besar dari waktu mulai.`);
    }
    if (start < previousEnd - 0.001) {
      throw new Error(`Segmen ${label} tumpang tindih dengan segmen sebelumnya.`);
    }
    previousEnd = end;
    const duration = round1(end - start);
    return {
      stage,
      label,
      start: round1(start),
      end: round1(end),
      duration,
      percent: totalDuration > 0 ? round1((duration / totalDuration) * 100) : 0,
      text: String(raw.text || "").slice(0, 280),
      cueCount: Number(raw.cueCount) || 0,
    };
  });
}

async function segmentWithAi(cues, totalDuration) {
  const { gemini: geminiKey, groq: groqKey } = await getApiKeys();
  if (!geminiKey && !groqKey) return null;

  const numbered = cues
    .map((cue, index) => `${index}. [${cue.start}-${cue.end} dtk] ${cue.text}`)
    .join("\n");
  const prompt = [
    "Kamu menganalisa struktur naskah video afiliasi pendek berbahasa Indonesia.",
    `Total durasi ${totalDuration} detik. Berikut transkrip per baris bernomor:`,
    numbered,
    "",
    "Tentukan nomor baris pertama untuk tiap segmen berurutan: hook, masalah, produk, bukti, cta.",
    "Hook selalu mulai baris 0. Nomor harus naik dan tiap segmen minimal satu baris bila baris cukup.",
    'Balas HANYA JSON: {"hook":0,"masalah":N,"produk":N,"bukti":N,"cta":N}',
  ].join("\n");

  let rawText;
  if (geminiKey) {
    const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      },
    );
    if (!response.ok) throw new Error(`Gemini menolak permintaan (HTTP ${response.status}).`);
    const data = await response.json();
    rawText = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("");
  } else {
    const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqKey}` },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });
    if (!response.ok) throw new Error(`Groq menolak permintaan (HTTP ${response.status}).`);
    const data = await response.json();
    rawText = data?.choices?.[0]?.message?.content;
  }

  const parsed = JSON.parse(String(rawText || "").replace(/^```(?:json)?|```$/g, "").trim());
  const starts = SEGMENT_STAGES.map(({ stage }) => Number(parsed[stage]));
  if (starts.some((value) => !Number.isInteger(value) || value < 0 || value >= cues.length)) {
    throw new Error("Hasil AI di luar rentang baris transkrip.");
  }
  for (let index = 1; index < starts.length; index += 1) {
    if (starts[index] <= starts[index - 1]) throw new Error("Hasil AI tidak berurutan.");
  }
  const assignment = cues.map((_, cueIndex) => {
    let stage = 0;
    starts.forEach((start, stageIndex) => {
      if (cueIndex >= start) stage = stageIndex;
    });
    return stage;
  });
  return { assignment, provider: geminiKey ? "gemini" : "groq" };
}

export async function analyzeTranscript(transcript, options = {}) {
  const { format = "auto", durationSeconds = 0, useAi = false } = options;
  const { cues, format: detectedFormat, estimatedTiming } = parseTranscript(transcript, {
    format,
    durationSeconds,
  });
  const totalDuration = round1(
    durationSeconds > 0 ? durationSeconds : cues[cues.length - 1].end,
  );

  let assignment;
  let method = "aturan";
  let warning = estimatedTiming
    ? "Transkrip tanpa timestamp: waktu tiap baris diperkirakan dari jumlah kata."
    : null;
  if (useAi) {
    try {
      const aiResult = await segmentWithAi(cues, totalDuration);
      if (aiResult) {
        assignment = aiResult.assignment;
        method = `ai-${aiResult.provider}`;
      } else {
        warning = [warning, "AI diminta tapi API key Gemini/Groq belum diatur; isi lewat tombol Pengaturan API. Memakai aturan kata kunci."]
          .filter(Boolean)
          .join(" ");
      }
    } catch (error) {
      warning = [warning, `AI gagal (${error.message}); memakai aturan kata kunci.`]
        .filter(Boolean)
        .join(" ");
    }
  }
  if (!assignment) assignment = segmentByRules(cues, totalDuration);

  return {
    cues,
    segments: buildSegments(cues, assignment, totalDuration),
    durationSeconds: totalDuration,
    format: detectedFormat,
    estimatedTiming,
    method,
    warning,
  };
}

export function durationBucket(durationSeconds) {
  if (durationSeconds <= 20) return "15";
  if (durationSeconds <= 45) return "30";
  if (durationSeconds <= 75) return "60";
  return "90+";
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : round1((sorted[middle - 1] + sorted[middle]) / 2);
}

export function medianTemplate(analyses, { category = "", bucket = "" } = {}) {
  const filtered = analyses.filter((analysis) => {
    if (category && (analysis.category || "").toLowerCase() !== category.toLowerCase()) return false;
    if (bucket && durationBucket(analysis.durationSeconds) !== String(bucket)) return false;
    return true;
  });
  const segments = SEGMENT_STAGES.map(({ stage, label }) => {
    const present = filtered
      .map((analysis) => analysis.segments?.find((segment) => segment.stage === stage))
      .filter((segment) => segment && segment.start !== null);
    return {
      stage,
      label,
      count: present.length,
      medianStart: median(present.map((segment) => segment.start)),
      medianEnd: median(present.map((segment) => segment.end)),
      medianDuration: median(present.map((segment) => segment.duration)),
      medianPercent: median(present.map((segment) => segment.percent)),
      durationRange: present.length
        ? [Math.min(...present.map((s) => s.duration)), Math.max(...present.map((s) => s.duration))]
        : null,
    };
  });
  return {
    category: category || null,
    bucket: bucket || null,
    count: filtered.length,
    medianDurationSeconds: median(filtered.map((analysis) => analysis.durationSeconds)),
    segments,
  };
}

// Pemetaan stage sceneTemplates ke segmen analisa.
export const SCENE_TO_SEGMENT = {
  hook: "hook",
  problem: "masalah",
  agitasi: "masalah",
  transisi: "produk",
  product_intro: "produk",
  product: "produk",
  demo: "produk",
  fitur: "produk",
  result: "bukti",
  cta: "cta",
};

export function compareWithSceneTemplate(template, sceneAllocations) {
  // sceneAllocations: [{stage, duration}] dari sceneTemplates untuk satu durasi.
  const total = sceneAllocations.reduce((sum, item) => sum + item.duration, 0);
  return SEGMENT_STAGES.map(({ stage, label }) => {
    const templateSegment = template.segments.find((segment) => segment.stage === stage);
    const sceneSeconds = sceneAllocations
      .filter((item) => SCENE_TO_SEGMENT[item.stage] === stage)
      .reduce((sum, item) => sum + item.duration, 0);
    const scenePercent = total > 0 ? round1((sceneSeconds / total) * 100) : 0;
    const medianPercent = templateSegment?.medianPercent ?? null;
    return {
      stage,
      label,
      medianPercent,
      medianDuration: templateSegment?.medianDuration ?? null,
      sceneTemplateSeconds: sceneSeconds,
      sceneTemplatePercent: scenePercent,
      differencePercent: medianPercent === null ? null : round1(medianPercent - scenePercent),
    };
  });
}

// Bagi ulang durasi scene mengikuti persen median template analisa.
// Segmen yang tidak punya scene (mis. durasi 15 dtk tanpa masalah/bukti)
// waktunya digabung ke scene produk agar total tetap utuh.
export function applyTemplateToScenes(scenes, templateSegments, totalSeconds) {
  const percentByStage = Object.fromEntries(
    templateSegments.map((segment) => [segment.stage, segment.medianPercent ?? segment.percent ?? 0]),
  );
  const percentTotal = Object.values(percentByStage).reduce((sum, value) => sum + value, 0);
  if (!(percentTotal > 0)) throw new Error("Template analisa tidak punya persen segmen yang valid.");

  const secondsBySegment = Object.fromEntries(
    Object.entries(percentByStage).map(([stage, percent]) => [
      stage,
      (totalSeconds * percent) / percentTotal,
    ]),
  );
  const scenesBySegment = {};
  scenes.forEach((scene, index) => {
    const segment = SCENE_TO_SEGMENT[scene.stage] || "produk";
    (scenesBySegment[segment] ||= []).push(index);
  });
  // Segmen tanpa scene: alihkan waktunya ke produk (atau scene pertama).
  for (const segment of Object.keys(secondsBySegment)) {
    if (!scenesBySegment[segment]?.length && secondsBySegment[segment] > 0) {
      const fallback = scenesBySegment.produk?.length ? "produk" : SCENE_TO_SEGMENT[scenes[0].stage];
      secondsBySegment[fallback] += secondsBySegment[segment];
      secondsBySegment[segment] = 0;
    }
  }

  const durations = scenes.map((scene, index) => {
    const segment = SCENE_TO_SEGMENT[scene.stage] || "produk";
    const group = scenesBySegment[segment];
    const groupOriginal = group.reduce((sum, i) => sum + scenes[i].duration, 0);
    const share = groupOriginal > 0 ? scene.duration / groupOriginal : 1 / group.length;
    return Math.max(0.5, secondsBySegment[segment] * share);
  });
  // Normalisasi agar total persis totalSeconds (pembulatan 0,1 dtk).
  const scale = totalSeconds / durations.reduce((sum, value) => sum + value, 0);
  const rounded = durations.map((value) => Math.max(0.5, round1(value * scale)));
  const drift = round1(totalSeconds - rounded.reduce((sum, value) => sum + value, 0));
  rounded[rounded.length - 1] = round1(rounded[rounded.length - 1] + drift);

  let cursor = 0;
  return scenes.map((scene, index) => {
    const start = round1(cursor);
    cursor += rounded[index];
    return {
      ...scene,
      duration: rounded[index],
      brief: {
        ...scene.brief,
        timing: `${start}-${round1(cursor)} detik`,
      },
    };
  });
}
