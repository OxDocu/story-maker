# Laporan Pengerjaan — Affiliate Story Maker

## Tahap 1: Fondasi backend

Disiapkan pada tahap ini:

- Struktur awal folder `server/`, termasuk `data/` dan `templates/`.
- `server/templates/sceneTemplates.js` berisi template prompt dan caption untuk lima stage: `hook`, `problem`, `product`, `result`, dan `cta`.
- `POST /api/generate-story` membuat story berisi lima scene dari lima field input, dengan placeholder `imageUrl`, lalu menyimpannya ke `server/data/stories.json`.
- `GET /api/stories` mengembalikan story yang tersimpan.
- Validasi input dasar dan respons error untuk request tidak valid.
- `server/package.json` dengan perintah `npm run dev` dan `npm start`.

## Tahap 2: Frontend kerangka

Disiapkan form lima field, tombol **Generate Story**, tampilan kartu lima stage, ekspor JSON, dan pemuatan story terakhir dari endpoint. Vite meneruskan request `/api` ke server pada port `3001`.

## Menjalankan aplikasi

Jalankan di dua terminal:

Terminal 1 — backend:

```powershell
cd server
npm install
npm run dev
```

Terminal 2 — frontend:

```powershell
cd client
npm install
npm run dev
```

Buka URL yang ditampilkan Vite (biasanya `http://localhost:5173`). API tersedia di `http://localhost:3001`. Untuk build frontend, jalankan `npm run build` dari folder `client`.

## Tahap 3: Durasi dan brief produksi

Alur form → scene → kartu → export JSON tetap dipertahankan. Penambahan:

- Form menyediakan **Durasi video** dengan pilihan 15 detik, 30 detik, 60 detik, dan 1-3 menit. Default 30 detik.
- `getScenesByDuration(duration, productData)` membentuk 3, 5, 6, atau 9 stage sesuai pilihan. Opsi 1-3 menit menggunakan standar 120 detik dengan alokasi: hook 5, problem 15, agitasi 15, transisi 3, product_intro 12, demo 20, fitur 15, result 15, dan CTA 20 detik.
- Opsi 15/30/60 detik juga memiliki alokasi per stage yang totalnya sama dengan durasi pilihan. Durasi hook selalu maksimal 6 detik.
- Setiap scene memiliki `duration` dalam detik dan `brief` berisi goal, visualDirection, onScreenText, tone, productionTip, timing, dan assetNeeded.
- Kartu scene menampilkan badge rentang waktu dan tombol **Lihat Panduan Produksi**.
- `POST /api/generate-story` menerima `duration`. Request lama tanpa field ini tetap memakai default 30 detik. Nilai numerik 6-180 detik juga didukung oleh fungsi dan API agar opsi durasi custom mudah ditambahkan nanti.
- Export JSON tetap memakai objek story dari API dan kini menyertakan `duration` di story/input serta durasi dan brief pada setiap scene.

## Cara tes fitur

1. Jalankan backend dan frontend mengikuti instruksi di atas, lalu buka aplikasi.
2. Pastikan pilihan **Durasi video** default ke **30 detik**.
3. Isi detail produk, lalu generate masing-masing pilihan durasi. Periksa jumlah kartu: 3 (15 detik), 5 (30 detik), 6 (60 detik), dan 9 (1-3 menit).
4. Periksa badge waktu di setiap kartu. Untuk 1-3 menit, jumlah durasi scene harus 120 detik; hook 5 detik dan alokasi lain sesuai daftar di atas.
5. Buka **Lihat Panduan Produksi** pada beberapa kartu. Brief harus menampilkan tujuan, arahan visual, teks layar, nada, tips, timing, dan aset.
6. Pilih **Export JSON**, buka file hasil ekspor, lalu pastikan terdapat `duration`, dan setiap item `scenes` memiliki `duration` (angka detik) serta seluruh field `brief`.
7. Untuk mencoba durasi custom langsung pada API, kirim `duration: 45` pada JSON request ke `POST /api/generate-story`; respons akan berisi 45 detik total dengan stage yang dipilih sesuai rentang dan timing terhitung otomatis.

## Tahap 4: Filter materi produk

- Form menerima **Materi produk** sebagai teks wajib dan **Poin utama (opsional)**. Poin yang diisi ikut diprioritaskan dalam daftar kandidat, tetapi tetap dinilai berdasarkan relevansinya terhadap masalah.
- `server/filterProductHighlights.js` memecah materi berdasarkan baris, koma, titik koma, dan tanda baca akhir kalimat. Filter memberi skor dari kecocokan kata kunci problem, mengurutkan poin, lalu mengambil maksimal tiga poin yang memiliki kecocokan.
- Setiap highlight berisi `text`, `relevanceReason`, dan `visualHint`. Stage `product`, `product_intro`, `demo`, dan `fitur` hanya menerima `productHighlights` yang sudah difilter; materi mentah tidak diteruskan ke template scene.
- Poin terpilih tampil pada kartu produk dan arahan relevansi/visualnya tersedia di panel brief.

### Cara tes filter

1. Masukkan problem **“Sabun berantakan dan mudah jatuh”**.
2. Pada **Materi produk**, masukkan beberapa poin, misalnya:

   ```text
   Rak anti-slip menjaga sabun tetap di tempat
   Tahan air dan mudah dibersihkan
   Warna putih minimalis
   Permukaan bertekstur membantu sabun tidak jatuh
   ```

3. Generate story. Pada kartu Produk, pastikan maksimal tiga poin ditampilkan dan poin yang menyebut sabun/jatuh muncul; poin tanpa kecocokan kata kunci tidak ikut ditampilkan.
4. Buka brief Produk untuk melihat `relevanceReason` dan `visualHint`. Ulangi dengan durasi **1-3 menit** untuk memeriksa poin yang sama pada Pengenalan produk, Demo, dan Fitur.
5. Isi **Poin utama (opsional)** dengan poin yang relevan dan generate ulang; poin manual ikut dipertimbangkan sebelum materi lengkap. Kosongkan field itu untuk memfilter materi lengkap saja.
6. Export JSON dan pastikan `productHighlights` tersedia di story serta di brief stage `product`, `product_intro`, `demo`, dan `fitur`. Tiap poin harus memiliki `text`, `relevanceReason`, dan `visualHint`.
