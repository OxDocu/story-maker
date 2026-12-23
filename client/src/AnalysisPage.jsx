import { useCallback, useEffect, useState } from "react";

const segmentColors = {
  hook: "bg-orange-500",
  masalah: "bg-amber-400",
  produk: "bg-emerald-500",
  bukti: "bg-sky-500",
  cta: "bg-violet-500",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition placeholder:text-slate-400 focus:border-orange-500 focus:ring-2 focus:ring-orange-100";
const labelClass = "mb-1 block text-sm font-medium text-slate-700";

function formatViews(views) {
  if (!views) return "";
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(".", ",")} jt views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1).replace(".", ",")} rb views`;
  return `${views} views`;
}

export default function AnalysisPage({ onApplyTemplate }) {
  const [form, setForm] = useState({
    title: "",
    platform: "TikTok",
    category: "",
    views: "",
    durationSeconds: "",
    transcript: "",
    useAi: false,
  });
  const [analyses, setAnalyses] = useState([]);
  const [selected, setSelected] = useState(null);
  const [segmentDraft, setSegmentDraft] = useState([]);
  const [templateData, setTemplateData] = useState(null);
  const [templateFilter, setTemplateFilter] = useState({ category: "", bucket: "30", duration: "30 detik" });
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAnalyses = useCallback(async () => {
    const response = await fetch("/api/analyses");
    if (!response.ok) throw new Error("Koleksi analisa tidak dapat dimuat.");
    const items = await response.json();
    setAnalyses(items);
    return items;
  }, []);

  const loadTemplate = useCallback(async (filter) => {
    const params = new URLSearchParams();
    if (filter.category) params.set("category", filter.category);
    if (filter.bucket) params.set("bucket", filter.bucket);
    params.set("duration", filter.duration);
    const response = await fetch(`/api/analysis-template?${params}`);
    if (!response.ok) throw new Error("Template median tidak dapat dimuat.");
    setTemplateData(await response.json());
  }, []);

  useEffect(() => {
    loadAnalyses()
      .then((items) => {
        if (items.length) selectAnalysis(items[items.length - 1]);
      })
      .catch(() => setError("Koleksi tidak dapat dimuat. Pastikan server backend berjalan."));
    loadTemplate(templateFilter).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectAnalysis(analysis) {
    setSelected(analysis);
    setSegmentDraft(
      (analysis.segments || []).map((segment) => ({
        stage: segment.stage,
        start: segment.start ?? 0,
        end: segment.end ?? analysis.durationSeconds,
        text: segment.text || "",
      })),
    );
  }

  function updateForm(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setForm((current) => ({
      ...current,
      transcript: text,
      title: current.title || file.name.replace(/\.(srt|vtt|txt)$/i, ""),
    }));
  }

  async function analyze(event) {
    event.preventDefault();
    setIsWorking(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/analyses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          views: form.views ? Number(form.views) : null,
          durationSeconds: form.durationSeconds ? Number(form.durationSeconds) : 0,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Analisa gagal.");
      await loadAnalyses();
      selectAnalysis(result);
      await loadTemplate(templateFilter);
      setNotice(
        result.method.startsWith("ai")
          ? "Struktur dibedah dengan AI."
          : "Struktur dibedah dengan aturan kata kunci (estimasi, bisa diedit di bawah).",
      );
    } catch (requestError) {
      setError(requestError.message || "Tidak dapat terhubung ke server.");
    } finally {
      setIsWorking(false);
    }
  }

  async function saveSegments() {
    if (!selected) return;
    setIsWorking(true);
    setError("");
    try {
      const response = await fetch(`/api/analyses/${selected.id}/segments`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ segments: segmentDraft }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Segmen gagal disimpan.");
      await loadAnalyses();
      selectAnalysis(result);
      await loadTemplate(templateFilter);
      setNotice("Segmen tersimpan sebagai edit manual.");
    } catch (requestError) {
      setError(requestError.message || "Tidak dapat terhubung ke server.");
    } finally {
      setIsWorking(false);
    }
  }

  async function deleteAnalysis(analysis) {
    if (!window.confirm(`Hapus analisa "${analysis.title}" dari koleksi?`)) return;
    await fetch(`/api/analyses/${analysis.id}`, { method: "DELETE" });
    const items = await loadAnalyses();
    if (selected?.id === analysis.id) {
      if (items.length) selectAnalysis(items[items.length - 1]);
      else setSelected(null);
    }
    await loadTemplate(templateFilter);
  }

  function updateTemplateFilter(event) {
    const { name, value } = event.target;
    const next = { ...templateFilter, [name]: value };
    setTemplateFilter(next);
    loadTemplate(next).catch(() => setError("Template median tidak dapat dimuat."));
  }

  const template = templateData?.template;
  const comparison = templateData?.comparison;

  return (
    <div>
      <ol className="mb-5 flex flex-wrap gap-2 text-sm">
        {["1 · Kumpulkan", "2 · Bedah Struktur", "3 · Template & Script"].map((step, index) => (
          <li
            className={`rounded-lg px-3 py-1.5 font-medium ${
              index === 1 ? "bg-orange-500 text-white" : "border border-slate-300 bg-white text-slate-600"
            }`}
            key={step}
          >
            {step}
          </li>
        ))}
      </ol>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {notice && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.9fr)_minmax(0,1.1fr)]">
        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Kumpulkan video viral</h2>
          <p className="mt-1 text-sm text-slate-500">
            Tempel transkrip (teks, SRT, atau WebVTT dari Whisper/CapCut), lalu bedah strukturnya.
          </p>
          <form className="mt-4 space-y-3" onSubmit={analyze}>
            <label className="block">
              <span className={labelClass}>Judul video</span>
              <input className={inputClass} name="title" onChange={updateForm} placeholder="Contoh: Tisu sepatu viral" value={form.title} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={labelClass}>Platform</span>
                <select className={inputClass} name="platform" onChange={updateForm} value={form.platform}>
                  {["TikTok", "Instagram Reels", "Facebook Reels", "YouTube Shorts", "Shopee Video", "Lainnya"].map((platform) => (
                    <option key={platform}>{platform}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Kategori</span>
                <input className={inputClass} name="category" onChange={updateForm} placeholder="Contoh: Sepatu" value={form.category} />
              </label>
              <label className="block">
                <span className={labelClass}>Views</span>
                <input className={inputClass} min="0" name="views" onChange={updateForm} placeholder="2100000" type="number" value={form.views} />
              </label>
              <label className="block">
                <span className={labelClass}>Durasi (detik)</span>
                <input className={inputClass} min="0" name="durationSeconds" onChange={updateForm} placeholder="32" type="number" value={form.durationSeconds} />
              </label>
            </div>
            <label className="block">
              <span className={labelClass}>Transkrip</span>
              <textarea
                className={`${inputClass} min-h-40 font-mono text-xs leading-5`}
                name="transcript"
                onChange={updateForm}
                placeholder={"Tempel transkrip di sini, atau unggah file .srt/.vtt/.txt di bawah."}
                required
                value={form.transcript}
              />
            </label>
            <label className="block text-sm text-slate-600">
              Unggah file transkrip
              <input accept=".srt,.vtt,.txt" className="mt-1 block w-full text-sm" onChange={handleFile} type="file" />
            </label>
            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input checked={form.useAi} className="mt-0.5" name="useAi" onChange={updateForm} type="checkbox" />
              <span>
                Bedah dengan AI bila API key Gemini/Groq diisi di Pengaturan API (kanan atas). Tanpa key, memakai aturan
                kata kunci dan dilabeli estimasi.
              </span>
            </label>
            <button
              className="w-full rounded-lg bg-orange-500 px-4 py-2.5 font-semibold text-white transition hover:bg-orange-600 disabled:cursor-wait disabled:opacity-60"
              disabled={isWorking}
              type="submit"
            >
              {isWorking ? "Membedah..." : "Bedah Struktur"}
            </button>
          </form>

          {analyses.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-slate-800">Koleksi analisa ({analyses.length})</h3>
              <ul className="mt-2 space-y-2">
                {[...analyses].reverse().map((analysis) => (
                  <li
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
                      selected?.id === analysis.id ? "border-orange-400 bg-orange-50" : "border-slate-200"
                    }`}
                    key={analysis.id}
                  >
                    <button className="min-w-0 text-left" onClick={() => selectAnalysis(analysis)} type="button">
                      <span className="block truncate font-medium text-slate-800">{analysis.title}</span>
                      <span className="block text-xs text-slate-500">
                        {[analysis.platform, analysis.category, `${analysis.durationSeconds} dtk`, formatViews(analysis.views)]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </button>
                    <button
                      className="shrink-0 rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      onClick={() => deleteAnalysis(analysis)}
                      type="button"
                    >
                      Hapus
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">Pola struktur video ini</h2>
              {selected && (
                <span className="text-sm text-slate-500">
                  {selected.title} · total {selected.durationSeconds} dtk
                </span>
              )}
            </div>
            {selected ? (
              <>
                {selected.warning && (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{selected.warning}</p>
                )}
                <div className="mt-4 flex h-12 overflow-hidden rounded-lg text-white">
                  {selected.segments.map((segment) => (
                    <div
                      className={`${segmentColors[segment.stage]} flex min-w-0 flex-col justify-center px-2`}
                      key={segment.stage}
                      style={{ width: `${Math.max(segment.percent, 4)}%` }}
                      title={`${segment.label} ${segment.start ?? "-"}-${segment.end ?? "-"} dtk`}
                    >
                      <span className="truncate text-xs font-bold">{segment.label}</span>
                      <span className="truncate text-[11px]">
                        {segment.start ?? "-"}–{segment.end ?? "-"} dtk
                      </span>
                    </div>
                  ))}
                </div>
                <ul className="mt-4 space-y-3">
                  {selected.segments.map((segment, index) => (
                    <li className="grid grid-cols-[86px_118px_52px_1fr] items-center gap-2 text-sm" key={segment.stage}>
                      <span className="font-semibold text-slate-800">{segment.label}</span>
                      <span className="flex items-center gap-1 text-slate-600">
                        <input
                          aria-label={`Mulai ${segment.label}`}
                          className="w-14 rounded-md border border-slate-300 px-1.5 py-1 text-sm"
                          disabled={index === 0}
                          min="0"
                          onChange={(event) =>
                            setSegmentDraft((draft) =>
                              draft.map((item, i) => (i === index ? { ...item, start: event.target.value } : item)),
                            )
                          }
                          step="0.1"
                          type="number"
                          value={segmentDraft[index]?.start ?? ""}
                        />
                        –
                        <input
                          aria-label={`Selesai ${segment.label}`}
                          className="w-14 rounded-md border border-slate-300 px-1.5 py-1 text-sm"
                          disabled={index === selected.segments.length - 1}
                          min="0"
                          onChange={(event) =>
                            setSegmentDraft((draft) =>
                              draft.map((item, i) => (i === index ? { ...item, end: event.target.value } : item)),
                            )
                          }
                          step="0.1"
                          type="number"
                          value={segmentDraft[index]?.end ?? ""}
                        />
                      </span>
                      <span className="text-slate-500">{segment.percent}%</span>
                      <span className="min-w-0 truncate text-slate-600" title={segment.text}>
                        {segment.text || "—"}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    className="rounded-lg border border-orange-300 px-3 py-1.5 text-sm font-semibold text-orange-700 transition hover:bg-orange-50 disabled:opacity-60"
                    disabled={isWorking}
                    onClick={saveSegments}
                    type="button"
                  >
                    Simpan edit segmen
                  </button>
                  <span className="text-xs text-slate-500">
                    Metode: {selected.method === "aturan" ? "aturan kata kunci (estimasi)" : selected.method}
                  </span>
                </div>
                <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                  Catatan: ini pola naskah dari transkrip. Visual hook tetap perlu dicek sendiri.
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                Belum ada analisa. Tempel transkrip video viral di kiri, lalu pilih Bedah Struktur.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">
                Template median{template ? ` dari ${template.count} video sejenis` : ""}
              </h2>
              <span className="text-sm text-slate-500">Median tiap segmen</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <label className="block">
                <span className={labelClass}>Kategori</span>
                <input
                  className={inputClass}
                  name="category"
                  onChange={updateTemplateFilter}
                  placeholder="Semua"
                  value={templateFilter.category}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Kelompok durasi</span>
                <select className={inputClass} name="bucket" onChange={updateTemplateFilter} value={templateFilter.bucket}>
                  <option value="">Semua</option>
                  <option value="15">±15 dtk</option>
                  <option value="30">±30 dtk</option>
                  <option value="60">±60 dtk</option>
                  <option value="90+">90+ dtk</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Bandingkan durasi</span>
                <select className={inputClass} name="duration" onChange={updateTemplateFilter} value={templateFilter.duration}>
                  {["15 detik", "30 detik", "60 detik", "1-3 menit"].map((duration) => (
                    <option key={duration}>{duration}</option>
                  ))}
                </select>
              </label>
            </div>

            {template?.count ? (
              <>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-slate-500">
                        <th className="py-1 pr-2 font-medium">Segmen</th>
                        <th className="py-1 pr-2 font-medium">Median</th>
                        <th className="py-1 pr-2 font-medium">Durasi</th>
                        <th className="py-1 pr-2 font-medium">Persen</th>
                        <th className="py-1 pr-2 font-medium">Template bawaan</th>
                        <th className="py-1 font-medium">Selisih</th>
                      </tr>
                    </thead>
                    <tbody>
                      {template.segments.map((segment) => {
                        const row = comparison?.rows.find((item) => item.stage === segment.stage);
                        return (
                          <tr className="border-t border-slate-100" key={segment.stage}>
                            <td className="py-1.5 pr-2 font-semibold text-slate-800">{segment.label}</td>
                            <td className="py-1.5 pr-2 text-orange-600">
                              {segment.medianStart ?? "-"}–{segment.medianEnd ?? "-"} dtk
                            </td>
                            <td className="py-1.5 pr-2 text-slate-600">{segment.medianDuration ?? "-"} dtk</td>
                            <td className="py-1.5 pr-2 text-slate-600">{segment.medianPercent ?? "-"}%</td>
                            <td className="py-1.5 pr-2 text-slate-600">
                              {row ? `${row.sceneTemplateSeconds} dtk (${row.sceneTemplatePercent}%)` : "-"}
                            </td>
                            <td className="py-1.5 text-slate-600">
                              {row?.differencePercent === null || row?.differencePercent === undefined
                                ? "-"
                                : `${row.differencePercent > 0 ? "+" : ""}${row.differencePercent}%`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Selisih positif berarti segmen itu di video viral lebih panjang dari alokasi template
                  bawaan sceneTemplates untuk durasi {templateFilter.duration}.
                </p>
                <button
                  className="mt-4 rounded-lg bg-orange-500 px-4 py-2.5 font-semibold text-white transition hover:bg-orange-600"
                  onClick={() =>
                    onApplyTemplate({
                      category: template.category,
                      bucket: template.bucket,
                      count: template.count,
                      segments: template.segments,
                    })
                  }
                  type="button"
                >
                  Buat Kerangka Script dari Template Ini →
                </button>
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                Belum ada video pada filter ini. Kumpulkan beberapa video sejenis dulu, median-nya
                muncul di sini.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
