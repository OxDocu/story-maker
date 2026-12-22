const stopWords = new Set([
  "ada",
  "agar",
  "akan",
  "anda",
  "atau",
  "bagi",
  "bahwa",
  "dan",
  "dari",
  "dengan",
  "di",
  "ia",
  "jika",
  "juga",
  "karena",
  "ke",
  "kepada",
  "kita",
  "lebih",
  "oleh",
  "pada",
  "saat",
  "saja",
  "saya",
  "sebagai",
  "sehingga",
  "seperti",
  "sudah",
  "tanpa",
  "tentang",
  "tersebut",
  "tidak",
  "untuk",
  "yang",
  "bisa",
  "mudah",
  "produk",
]);

function getKeywords(text) {
  const normalized = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  return [
    ...new Set(
      (normalized.match(/[a-z0-9]+/g) || []).filter(
        (word) => word.length > 2 && !stopWords.has(word),
      ),
    ),
  ];
}

function keywordsMatch(left, right) {
  return (
    left === right ||
    (left.length >= 4 &&
      right.length >= 4 &&
      (left.startsWith(right) || right.startsWith(left)))
  );
}

function splitMaterialPoints(materials) {
  const uniquePoints = new Set();
  return materials
    .split(/[\n,;.!?]+/)
    .map((point) => point.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((point) => {
      const normalized = point.toLowerCase();
      if (!normalized || uniquePoints.has(normalized)) return false;
      uniquePoints.add(normalized);
      return true;
    });
}

export function filterProductHighlights(productMaterials, problem, maxPoints = 3) {
  if (typeof productMaterials !== "string" || typeof problem !== "string") {
    throw new TypeError("Materi produk dan masalah harus berupa string.");
  }
  if (!Number.isInteger(maxPoints) || maxPoints < 0) {
    throw new RangeError("maxPoints harus berupa bilangan bulat non-negatif.");
  }

  const problemKeywords = getKeywords(problem);
  return splitMaterialPoints(productMaterials)
    .map((text, index) => {
      const pointKeywords = getKeywords(text);
      const matchedKeywords = problemKeywords.filter((keyword) =>
        pointKeywords.some((pointKeyword) => keywordsMatch(keyword, pointKeyword)),
      );
      const exactMatches = matchedKeywords.filter((keyword) =>
        pointKeywords.includes(keyword),
      );
      const score = exactMatches.length * 2 + matchedKeywords.length - exactMatches.length;

      return { text, index, matchedKeywords, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, maxPoints)
    .map(({ text, matchedKeywords }) => ({
      text,
      relevanceReason: matchedKeywords.length
        ? `Relevan dengan masalah melalui kata kunci: ${matchedKeywords.join(", ")}.`
        : "Tidak ada kecocokan kata langsung; periksa kembali relevansi poin ini.",
      visualHint: `Tampilkan "${text}" melalui close-up atau demonstrasi penggunaan dengan teks overlay singkat.`,
    }));
}
