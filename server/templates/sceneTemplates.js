function formatProductHighlights(productHighlights) {
  return productHighlights?.length
    ? productHighlights.map(({ text }) => text).join("; ")
    : "poin produk yang paling relevan";
}

const stageTemplates = [
  {
    stage: "hook",
    goal: "Menarik perhatian penonton dalam beberapa detik pertama.",
    visualDirection: ({ character, environment, problem }) =>
      `Tampilkan ${character} menyadari ${problem} di ${environment} dengan komposisi pembuka yang kuat.`,
    onScreenText: ({ problem }) => `Pernah mengalami ${problem}?`,
    tone: "Penasaran dan langsung ke inti.",
    productionTip: "Mulai dengan gerakan atau perubahan visual sejak frame pertama.",
    assetNeeded: ["teks overlay"],
    imagePrompt: ({ productName, problem, environment, mood, character }) =>
      `A striking opening scene featuring ${character} in a ${environment}, noticing ${problem}. ${mood} atmosphere, visual teaser for ${productName}, vertical social media composition.`,
    caption: ({ problem }) => `Pernah mengalami ${problem}?`,
  },
  {
    stage: "problem",
    goal: "Menjelaskan masalah yang dekat dengan keseharian target penonton.",
    visualDirection: ({ character, environment, problem }) =>
      `Perlihatkan ${character} menghadapi ${problem} di ${environment} secara relatable.`,
    onScreenText: ({ problem }) => problem,
    tone: "Empatik dan relatable.",
    productionTip: "Gunakan ekspresi dan detail situasi yang terasa nyata.",
    assetNeeded: ["teks overlay"],
    imagePrompt: ({ productName, problem, environment, mood, character }) =>
      `Show ${character} dealing with ${problem} in a ${environment}, before using ${productName}. ${mood} tone, relatable everyday moment, vertical social media composition.`,
    caption: ({ problem }) => `Masalah kecil ini bisa mengganggu aktivitas: ${problem}.`,
  },
  {
    stage: "agitasi",
    goal: "Menegaskan dampak masalah agar kebutuhan akan solusi terasa jelas.",
    visualDirection: ({ character, environment, problem }) =>
      `Tunjukkan dampak ${problem} pada aktivitas ${character} di ${environment}, tanpa berlebihan.`,
    onScreenText: ({ problem }) => `Jangan biarkan ${problem} mengganggu harimu.`,
    tone: "Meyakinkan dan sedikit mendesak, tetap realistis.",
    productionTip: "Bangun intensitas lewat potongan gambar dan ekspresi, bukan klaim berlebihan.",
    assetNeeded: ["efek suara transisi", "teks overlay"],
    imagePrompt: ({ productName, problem, environment, mood, character }) =>
      `Show the frustrating impact of ${problem} on ${character} in a ${environment}, before introducing ${productName}. ${mood} tone, believable close-up details, vertical social media composition.`,
    caption: ({ problem }) => `Kalau dibiarkan, ${problem} bisa terus mengganggu.`,
  },
  {
    stage: "transisi",
    goal: "Menghubungkan masalah dengan kemunculan solusi.",
    visualDirection: ({ environment, productName }) =>
      `Gunakan transisi visual dari situasi di ${environment} menuju ${productName}.`,
    onScreenText: () => "Saatnya cari solusi praktis.",
    tone: "Optimistis dan memberi harapan.",
    productionTip: "Pakai cut atau gerakan kamera yang mengarahkan fokus ke produk.",
    assetNeeded: ["efek suara transisi"],
    imagePrompt: ({ productName, environment, mood }) =>
      `A smooth visual transition from the everyday setting of a ${environment} toward ${productName}. ${mood} lighting, vertical social media composition.`,
    caption: () => "Ada cara praktis untuk membuatnya lebih mudah.",
  },
  {
    stage: "product_intro",
    goal: "Memperkenalkan produk melalui poin yang paling relevan dengan masalah.",
    visualDirection: ({ productName, environment, mood, productHighlights }) =>
      `Perkenalkan ${productName} di ${environment} dengan suasana ${mood}; tekankan: ${formatProductHighlights(productHighlights)}.`,
    onScreenText: ({ productName, productHighlights }) =>
      productHighlights?.[0]?.text || `Kenalan dengan ${productName}`,
    tone: "Informatif dan percaya diri.",
    productionTip: "Pastikan produk terlihat jelas dan hanya tampilkan poin yang sudah difilter.",
    assetNeeded: ["nama produk sebagai teks overlay"],
    imagePrompt: ({ productName, environment, mood, productHighlights }) =>
      `Introduce ${productName} clearly in a ${environment}, highlighting ${formatProductHighlights(productHighlights)}. ${mood} lighting and styling, product-focused vertical social media composition.`,
    caption: ({ productName, productHighlights }) =>
      `Kenalan dengan ${productName}: ${formatProductHighlights(productHighlights)}.`,
  },
  {
    stage: "product",
    goal: "Menampilkan produk dan poin terpenting yang menjawab masalah.",
    visualDirection: ({ productName, environment, mood, productHighlights }) =>
      `Tampilkan hero shot ${productName} di ${environment} dengan pencahayaan ${mood}; tonjolkan ${formatProductHighlights(productHighlights)}.`,
    onScreenText: ({ productName, productHighlights }) =>
      productHighlights?.[0]?.text || productName,
    tone: "Jelas dan meyakinkan.",
    productionTip: "Ambil close-up produk dan pastikan visual hanya mendukung poin yang sudah difilter.",
    assetNeeded: ["close-up produk"],
    imagePrompt: ({ productName, environment, mood, productHighlights }) =>
      `Hero shot of ${productName} clearly visible in a ${environment}, emphasizing ${formatProductHighlights(productHighlights)}. ${mood} lighting and styling, clean product-focused vertical social media composition.`,
    caption: ({ productName, productHighlights }) =>
      `${productName}: ${formatProductHighlights(productHighlights)}.`,
  },
  {
    stage: "demo",
    goal: "Mendemonstrasikan cara produk menyampaikan poin yang relevan dengan masalah.",
    visualDirection: ({ character, productName, environment, productHighlights }) =>
      `Perlihatkan ${character} menggunakan ${productName} di ${environment} untuk menunjukkan ${formatProductHighlights(productHighlights)}.`,
    onScreenText: () => "Praktis digunakan",
    tone: "Demonstratif dan mudah diikuti.",
    productionTip: "Rekam langkah penggunaan yang membuktikan poin terpilih; jangan menambah klaim dari materi mentah.",
    assetNeeded: ["shot penggunaan produk"],
    imagePrompt: ({ productName, environment, mood, character, productHighlights }) =>
      `Show ${character} demonstrating how to use ${productName} in a ${environment} to show ${formatProductHighlights(productHighlights)}. ${mood} atmosphere, clear product interaction, vertical social media composition.`,
    caption: ({ productName, productHighlights }) =>
      `Lihat ${productName} dalam penggunaan: ${formatProductHighlights(productHighlights)}.`,
  },
  {
    stage: "fitur",
    goal: "Menyoroti fitur terpilih yang mendukung solusi untuk masalah.",
    visualDirection: ({ productName, environment, productHighlights }) =>
      `Ambil detail ${productName} di ${environment} untuk menonjolkan ${formatProductHighlights(productHighlights)}.`,
    onScreenText: ({ productName, productHighlights }) =>
      productHighlights?.[0]?.text || `Detail ${productName}`,
    tone: "Informatif dan spesifik.",
    productionTip: "Sebutkan hanya poin yang terpilih dan dapat diverifikasi.",
    assetNeeded: ["teks penanda fitur"],
    imagePrompt: ({ productName, environment, mood, productHighlights }) =>
      `Show detailed close-ups of ${productName} in a ${environment}, emphasizing ${formatProductHighlights(productHighlights)} without unsupported claims. ${mood} lighting, vertical social media composition.`,
    caption: ({ productName, productHighlights }) =>
      `Poin utama ${productName}: ${formatProductHighlights(productHighlights)}.`,
  },
  {
    stage: "result",
    goal: "Menunjukkan hasil penggunaan yang masuk akal dan relevan.",
    visualDirection: ({ productName, environment, mood, character }) =>
      `Tampilkan ${character} menikmati ${environment} yang lebih tertata setelah menggunakan ${productName}, dengan suasana ${mood}.`,
    onScreenText: () => "Lebih rapi, lebih nyaman",
    tone: "Puas dan tetap realistis.",
    productionTip: "Gunakan perbandingan sebelum/sesudah yang konsisten dan tidak menjanjikan hasil mutlak.",
    assetNeeded: ["visual hasil penggunaan"],
    imagePrompt: ({ productName, environment, mood, character }) =>
      `Show ${character} enjoying the improved ${environment} after using ${productName}. Communicate a satisfying, believable result with a ${mood} atmosphere, vertical social media composition.`,
    caption: ({ productName, mood }) => `Setelah menggunakan ${productName}, suasana terasa lebih ${mood}.`,
  },
  {
    stage: "cta",
    goal: "Mengajak penonton mengambil langkah berikutnya.",
    visualDirection: ({ productName, environment, mood }) =>
      `Tutup dengan ${productName} terlihat jelas di ${environment} dan ruang untuk ajakan bertindak.`,
    onScreenText: () => "Cek detailnya sekarang",
    tone: "Ramah dan mengajak.",
    productionTip: "Akhiri dengan ajakan singkat dan sisakan waktu agar teks terbaca.",
    assetNeeded: ["teks CTA", "tautan atau informasi produk"],
    imagePrompt: ({ productName, environment, mood }) =>
      `A polished closing scene with ${productName} displayed in a ${environment}, inviting viewers to learn more. ${mood} atmosphere, clear space for a call-to-action, vertical social media composition.`,
    caption: ({ productName }) => `Tertarik mencoba ${productName}? Cek detailnya sekarang!`,
  },
];

export const sceneTemplates = stageTemplates.filter(({ stage }) =>
  ["hook", "problem", "product", "result", "cta"].includes(stage),
);

const durationPresets = {
  "15 detik": {
    seconds: 15,
    stages: ["hook", "product", "cta"],
    allocations: [3, 8, 4],
  },
  "30 detik": {
    seconds: 30,
    stages: ["hook", "problem", "product", "result", "cta"],
    allocations: [4, 6, 9, 7, 4],
  },
  "60 detik": {
    seconds: 60,
    stages: ["hook", "problem", "agitasi", "product", "result", "cta"],
    allocations: [5, 8, 10, 17, 12, 8],
  },
  "1-3 menit": {
    seconds: 120,
    stages: ["hook", "problem", "agitasi", "transisi", "product_intro", "demo", "fitur", "result", "cta"],
    allocations: [5, 15, 15, 3, 12, 20, 15, 15, 20],
  },
};

const stageWeights = {
  hook: 1,
  problem: 1.5,
  agitasi: 1.5,
  transisi: 0.5,
  product_intro: 1.2,
  product: 1.5,
  demo: 2,
  fitur: 1.5,
  result: 1.5,
  cta: 1.2,
};

function allocateCustomDuration(totalSeconds, stages) {
  if (!Number.isInteger(totalSeconds) || totalSeconds < stages.length) {
    throw new RangeError("Durasi custom harus berupa detik bulat yang cukup untuk semua stage.");
  }

  const weights = stages.map((stage) => stageWeights[stage]);
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  const targets = weights.map((weight) => (totalSeconds * weight) / weightTotal);
  const hookIndex = stages.indexOf("hook");

  if (hookIndex !== -1 && targets[hookIndex] > 6) {
    const remaining = totalSeconds - 6;
    const remainingWeight = weightTotal - weights[hookIndex];
    targets[hookIndex] = 6;
    targets.forEach((_, index) => {
      if (index !== hookIndex) {
        targets[index] = (remaining * weights[index]) / remainingWeight;
      }
    });
  }

  const allocations = targets.map((target, index) =>
    Math.max(1, Math.min(index === hookIndex ? 6 : totalSeconds, Math.floor(target))),
  );
  let difference = totalSeconds - allocations.reduce((sum, value) => sum + value, 0);

  while (difference > 0) {
    let bestIndex = -1;
    for (let index = 0; index < stages.length; index += 1) {
      if (index === hookIndex && allocations[index] >= 6) continue;
      if (
        bestIndex === -1 ||
        targets[index] - allocations[index] > targets[bestIndex] - allocations[bestIndex]
      ) {
        bestIndex = index;
      }
    }
    allocations[bestIndex] += 1;
    difference -= 1;
  }

  while (difference < 0) {
    const index = allocations.findIndex(
      (value, candidate) => value > 1 && candidate !== hookIndex,
    );
    if (index === -1) {
      throw new RangeError("Durasi custom tidak dapat dibagi ke stage yang dipilih.");
    }
    allocations[index] -= 1;
    difference += 1;
  }

  return allocations;
}

function getDurationConfig(duration) {
  const preset = durationPresets[duration];
  if (preset) return preset;

  const seconds = typeof duration === "number" ? duration : Number(duration);
  if (!Number.isInteger(seconds) || seconds < 6 || seconds > 180) {
    throw new RangeError("Durasi harus berupa opsi yang tersedia atau angka detik antara 6 dan 180.");
  }

  let stages;
  if (seconds <= 15) {
    stages = ["hook", "product", "cta"];
  } else if (seconds <= 30) {
    stages = ["hook", "problem", "product", "result", "cta"];
  } else if (seconds <= 60) {
    stages = ["hook", "problem", "agitasi", "product", "result", "cta"];
  } else {
    stages = durationPresets["1-3 menit"].stages;
  }

  return { seconds, stages, allocations: allocateCustomDuration(seconds, stages) };
}

// Alokasi detik per stage untuk satu durasi, dipakai modul Analisa
// untuk membandingkan template bawaan dengan pola video viral.
export function getStageAllocations(duration) {
  const { seconds, stages, allocations } = getDurationConfig(duration);
  return {
    totalSeconds: seconds,
    allocations: stages.map((stage, index) => ({ stage, duration: allocations[index] })),
  };
}

export function getScenesByDuration(duration, productData) {
  const { stages, allocations } = getDurationConfig(duration);
  let startTime = 0;

  return stages.map((stage, index) => {
    const template = stageTemplates.find((item) => item.stage === stage);
    const usesProductHighlights = ["product", "product_intro", "demo", "fitur"].includes(stage);
    const sceneDuration = allocations[index];
    const endTime = startTime + sceneDuration;
    const scene = {
      stage,
      imagePrompt: template.imagePrompt(productData),
      caption: template.caption(productData),
      duration: sceneDuration,
      brief: {
        goal: template.goal,
        visualDirection: template.visualDirection(productData),
        onScreenText: template.onScreenText(productData),
        tone: template.tone,
        productionTip: template.productionTip,
        timing: `${startTime}-${endTime} detik`,
        assetNeeded: [...template.assetNeeded],
        ...(usesProductHighlights
          ? { productHighlights: productData.productHighlights || [] }
          : {}),
      },
    };
    startTime = endTime;
    return scene;
  }).map((scene, index) => ({
    ...scene,
    order: index + 1,
  }));
}
