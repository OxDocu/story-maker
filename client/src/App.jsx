import { useEffect, useState } from "react";
import AnalysisPage from "./AnalysisPage.jsx";

const initialForm = {
  productName: "",
  problem: "",
  environment: "",
  mood: "",
  character: "",
  duration: "30 detik",
  productMaterials: "",
  productKeyPoints: "",
};

const fields = [
  { name: "productName", label: "Nama produk", placeholder: "Contoh: Rak sabun minimalis" },
  { name: "problem", label: "Masalah yang diselesaikan", placeholder: "Contoh: Sabun berantakan dan mudah jatuh" },
  { name: "environment", label: "Lingkungan", placeholder: "Contoh: Kamar mandi" },
  { name: "mood", label: "Suasana", placeholder: "Contoh: Bersih dan segar" },
  { name: "character", label: "Karakter", placeholder: "Contoh: Wanita 25–30 tahun" },
];

const stageLabels = {
  hook: "Hook",
  problem: "Masalah",
  agitasi: "Agitasi",
  transisi: "Transisi",
  product_intro: "Pengenalan produk",
  product: "Produk",
  demo: "Demo",
  fitur: "Fitur",
  result: "Hasil",
  cta: "CTA",
};

const durationOptions = ["15 detik", "30 detik", "60 detik", "1-3 menit"];

export default function App() {
  const [form, setForm] = useState(initialForm);
  const [story, setStory] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");
  const [openBriefSceneId, setOpenBriefSceneId] = useState(null);
  const [page, setPage] = useState("story");
  const [analysisTemplate, setAnalysisTemplate] = useState(null);
  const [apiPanelOpen, setApiPanelOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState(null);
  const [apiDraft, setApiDraft] = useState({ gemini: "", groq: "" });
  const [apiTouched, setApiTouched] = useState({ gemini: false, groq: false });
  const [apiSaving, setApiSaving] = useState(false);
  const [apiMessage, setApiMessage] = useState("");

  useEffect(() => {
    async function loadLatestStory() {
      try {
        const response = await fetch("/api/stories");
        if (!response.ok) {
          throw new Error("Riwayat story tidak dapat dimuat.");
        }
        const stories = await response.json();
        if (stories.length > 0) {
          setStory(stories[stories.length - 1]);
        }
      } catch {
        setError("Riwayat tidak dapat dimuat. Pastikan server backend sedang berjalan.");
      }
    }

    loadLatestStory();
  }, []);

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function generateStory(event) {
    event.preventDefault();
    setIsGenerating(true);
    setError("");

    try {
      const response = await fetch("/api/generate-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          analysisTemplate ? { ...form, analysisTemplate } : form,
        ),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Story gagal dibuat.");
      }
      setStory(result);
    } catch (requestError) {
      setError(requestError.message || "Tidak dapat terhubung ke server.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function openApiPanel() {
    setApiPanelOpen(true);
    setApiMessage("");
    setApiDraft({ gemini: "", groq: "" });
    setApiTouched({ gemini: false, groq: false });
    try {
      const response = await fetch("/api/settings/api-keys");
      if (response.ok) setApiStatus(await response.json());
    } catch {
      setApiMessage("Status API key tidak dapat dimuat. Pastikan server berjalan.");
    }
  }

  async function saveApiKeys() {
    setApiSaving(true);
    setApiMessage("");
    try {
      const body = {};
      if (apiTouched.gemini) body.gemini = apiDraft.gemini.trim();
      if (apiTouched.groq) body.groq = apiDraft.groq.trim();
      const response = await fetch("/api/settings/api-keys", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "API key gagal disimpan.");
      setApiStatus(result);
      setApiDraft({ gemini: "", groq: "" });
      setApiTouched({ gemini: false, groq: false });
      setApiMessage("Tersimpan. Bedah dengan AI langsung memakai key ini.");
    } catch (requestError) {
      setApiMessage(requestError.message || "Tidak dapat terhubung ke server.");
    } finally {
      setApiSaving(false);
    }
  }

  function exportJson() {
    if (!story) return;
    const file = new Blob([JSON.stringify(story, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `affiliate-story-${story.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="relative mb-10">
          <button
            className="absolute right-0 top-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100"
            onClick={openApiPanel}
            type="button"
          >
            ⚙ Pengaturan API
          </button>
          {apiPanelOpen && (
            <section
              aria-label="Pengaturan API"
              className="absolute right-0 top-12 z-20 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            >
              <h2 className="text-lg font-semibold">Pengaturan API</h2>
              <p className="mt-1 text-sm text-slate-600">
                Isi salah satu saja juga bisa. Gemini dipakai duluan, Groq jadi cadangan.
              </p>
              {[
                ["gemini", "GEMINI_API_KEY", "Tempel API key Gemini"],
                ["groq", "GROQ_API_KEY", "Tempel API key Groq"],
              ].map(([name, label, placeholder]) => (
                <label className="mt-4 block" key={name}>
                  <span className="mb-1.5 flex items-center justify-between text-sm font-medium text-slate-700">
                    {label}
                    <span
                      className={
                        apiStatus?.[name]?.saved
                          ? "text-xs font-semibold text-emerald-600"
                          : "text-xs font-medium text-slate-400"
                      }
                    >
                      {apiStatus?.[name]?.saved
                        ? `Sudah tersimpan ${apiStatus[name].masked}`
                        : "Belum diisi"}
                    </span>
                  </span>
                  <input
                    autoComplete="off"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                    onChange={(event) => {
                      setApiDraft((current) => ({ ...current, [name]: event.target.value }));
                      setApiTouched((current) => ({ ...current, [name]: true }));
                    }}
                    placeholder={
                      apiStatus?.[name]?.saved
                        ? "Kosongkan lalu Simpan untuk menghapus"
                        : placeholder
                    }
                    type="password"
                    value={apiDraft[name]}
                  />
                </label>
              ))}
              {apiMessage && (
                <p className="mt-4 rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-800" role="status">
                  {apiMessage}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                  onClick={() => setApiPanelOpen(false)}
                  type="button"
                >
                  Tutup
                </button>
                <button
                  className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60"
                  disabled={apiSaving}
                  onClick={saveApiKeys}
                  type="button"
                >
                  {apiSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
              <p className="mt-4 text-xs text-slate-400">
                Tersimpan lokal di server-mu, tidak ikut Git.
              </p>
            </section>
          )}
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-violet-700">
            Affiliate Story Maker
          </p>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
            Ubah satu produk menjadi rangkaian adegan.
          </h1>
          <p className="mt-3 max-w-2xl text-slate-600">
            Isi detail produk. Kerangka ini akan menyusun prompt gambar dan
            caption dari hook hingga ajakan bertindak.
          </p>
          <nav className="mt-6 flex gap-2" aria-label="Halaman">
            {[
              ["story", "Buat Story"],
              ["analisa", "Analisa Video Viral"],
            ].map(([key, label]) => (
              <button
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  page === key
                    ? "bg-violet-700 text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
                key={key}
                onClick={() => setPage(key)}
                type="button"
              >
                {label}
              </button>
            ))}
          </nav>
        </header>

        {page === "analisa" ? (
          <AnalysisPage
            onApplyTemplate={(template) => {
              setAnalysisTemplate(template);
              setPage("story");
            }}
          />
        ) : (
        <>

        {analysisTemplate && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-300 bg-orange-50 px-4 py-3 text-sm text-orange-900">
            <span>
              Memakai template pola dari {analysisTemplate.count} video viral
              {analysisTemplate.category ? ` kategori ${analysisTemplate.category}` : ""}
              {analysisTemplate.bucket ? ` kelompok ±${analysisTemplate.bucket} detik` : ""}.
              Alokasi detik scene mengikuti median segmen Hook–CTA.
            </span>
            <button
              className="rounded-lg border border-orange-300 bg-white px-3 py-1.5 font-semibold text-orange-700 hover:bg-orange-100"
              onClick={() => setAnalysisTemplate(null)}
              type="button"
            >
              Lepas template
            </button>
          </div>
        )}
        <div className="grid gap-8 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
          <section className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Detail produk</h2>
            <form className="mt-6 space-y-4" onSubmit={generateStory}>
              {fields.map((field) => (
                <label className="block" key={field.name}>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    {field.label}
                  </span>
                  <input
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                    name={field.name}
                    onChange={updateForm}
                    placeholder={field.placeholder}
                    required
                    value={form[field.name]}
                  />
                </label>
              ))}

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Materi produk
                </span>
                <textarea
                  className="min-h-32 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  name="productMaterials"
                  onChange={updateForm}
                  placeholder="Tempelkan semua informasi produk. Pisahkan poin dengan baris, koma, atau titik."
                  required
                  value={form.productMaterials}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Poin utama (opsional)
                </span>
                <textarea
                  className="min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  name="productKeyPoints"
                  onChange={updateForm}
                  placeholder="Tulis poin produk yang menurut Anda paling penting."
                  value={form.productKeyPoints}
                />
                <span className="mt-1 block text-xs text-slate-500">
                  Jika diisi, poin ini ikut dipertimbangkan lebih dulu dan tetap difilter berdasarkan masalah.
                </span>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Durasi video
                </span>
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  name="duration"
                  onChange={updateForm}
                  value={form.duration}
                >
                  {durationOptions.map((duration) => (
                    <option key={duration} value={duration}>
                      {duration}
                    </option>
                  ))}
                </select>
              </label>

              {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                  {error}
                </p>
              )}

              <button
                className="w-full rounded-lg bg-violet-700 px-4 py-3 font-semibold text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60"
                disabled={isGenerating}
                type="submit"
              >
                {isGenerating ? "Membuat story..." : "Generate Story"}
              </button>
            </form>
          </section>

          <section aria-live="polite">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Hasil cerita</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {story
                    ? `Urutan cerita dari hook hingga CTA · ${story.duration || story.input?.duration || "30 detik"}`
                    : "Hasil akan muncul di sini."}
                </p>
              </div>
              {story && (
                <button
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                  onClick={exportJson}
                  type="button"
                >
                  Export JSON
                </button>
              )}
            </div>

            {story ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {story.scenes.map((scene) => (
                  <article
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    key={scene.id}
                  >
                    <img
                      alt={`Placeholder untuk adegan ${stageLabels[scene.stage] || scene.stage}`}
                      className="aspect-[4/5] w-full bg-slate-100 object-cover"
                      src={scene.imageUrl}
                    />
                    <div className="p-4">
                      <p className="text-xs font-bold uppercase tracking-[0.15em] text-violet-700">
                        {scene.order}. {stageLabels[scene.stage] || scene.stage}
                      </p>
                      {scene.brief?.timing && (
                        <span className="mt-2 inline-flex rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
                          {scene.brief.timing}
                        </span>
                      )}
                      <p className="mt-2 text-sm leading-6 text-slate-700">{scene.caption}</p>
                      {scene.brief?.productHighlights && (
                        <div className="mt-4 rounded-xl bg-violet-50 p-3">
                          <p className="text-sm font-semibold text-slate-800">
                            Poin utama yang diambil
                          </p>
                          {scene.brief.productHighlights.length ? (
                            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-700">
                              {scene.brief.productHighlights.map((highlight, index) => (
                                <li key={`${scene.id}-highlight-${index}`}>{highlight.text}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-2 text-sm text-slate-600">
                              Tidak ditemukan poin yang cocok dengan kata kunci masalah. Tambahkan
                              materi dengan kata kunci yang relevan.
                            </p>
                          )}
                        </div>
                      )}
                      <button
                        aria-expanded={openBriefSceneId === scene.id}
                        className="mt-4 rounded-lg border border-violet-200 px-3 py-2 text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
                        onClick={() =>
                          setOpenBriefSceneId((current) =>
                            current === scene.id ? null : scene.id,
                          )
                        }
                        type="button"
                      >
                        {openBriefSceneId === scene.id
                          ? "Tutup Panduan Produksi"
                          : "Lihat Panduan Produksi"}
                      </button>
                      {openBriefSceneId === scene.id && (
                        <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-3 text-sm">
                          {scene.brief ? (
                            <>
                              {[
                                ["Tujuan", scene.brief.goal],
                                ["Arahan visual", scene.brief.visualDirection],
                                ["Teks di layar", scene.brief.onScreenText],
                                ["Nada", scene.brief.tone],
                                ["Tips produksi", scene.brief.productionTip],
                                ["Timing", scene.brief.timing],
                              ].map(([label, value]) => (
                                <div key={label}>
                                  <p className="font-semibold text-slate-800">{label}</p>
                                  <p className="mt-0.5 leading-5 text-slate-600">{value}</p>
                                </div>
                              ))}
                              <div>
                                <p className="font-semibold text-slate-800">Aset tambahan</p>
                                {scene.brief.assetNeeded?.length ? (
                                  <ul className="mt-0.5 list-inside list-disc text-slate-600">
                                    {scene.brief.assetNeeded.map((asset) => (
                                      <li key={asset}>{asset}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="mt-0.5 text-slate-600">Tidak ada aset tambahan.</p>
                                )}
                              </div>
                              {scene.brief.productHighlights && (
                                <div>
                                  <p className="font-semibold text-slate-800">
                                    Poin relevan dan arahan visual
                                  </p>
                                  <ul className="mt-1 space-y-2 text-slate-600">
                                    {scene.brief.productHighlights.map((highlight, index) => (
                                      <li key={`${scene.id}-brief-highlight-${index}`}>
                                        <p className="font-medium text-slate-700">{highlight.text}</p>
                                        <p>{highlight.relevanceReason}</p>
                                        <p>{highlight.visualHint}</p>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </>
                          ) : (
                            <p className="text-slate-600">
                              Brief belum tersedia untuk story lama. Generate ulang story untuk
                              mendapatkan panduan produksi.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="flex min-h-64 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 text-center text-sm text-slate-500">
                Lengkapi formulir, lalu pilih <strong className="mx-1 text-slate-700">Generate Story</strong>
                untuk membuat adegan sesuai durasi video.
              </div>
            )}
          </section>
        </div>
        </>
        )}
        <p className="mt-8 text-center text-xs text-slate-400">
          Gambar masih berupa placeholder. Prompt yang dihasilkan dapat digunakan
          saat integrasi image generation ditambahkan.
        </p>
      </div>
    </main>
  );
}
