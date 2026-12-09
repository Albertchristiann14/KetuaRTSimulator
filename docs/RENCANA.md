# Rencana Teknis & Implementasi (M0 & M1)

Dokumen ini menjabarkan struktur folder, keputusan teknis, dan urutan pengerjaan untuk prototipe **Ketua RT Simulator** (cakupan M0 & M1).

---

## 1. Struktur Folder

```text
KetuaRTSimulator/
├── PRD Ketua RT Simulator v0.3.pdf
├── docs/
│   ├── PEMAHAMAN.md
│   ├── RENCANA.md
│   ├── DEVIATIONS.md          # Catatan penyimpangan dari PRD (bila ada)
│   └── PERTANYAAN.md          # Pertanyaan terbuka atau asumsi konservatif
├── public/
│   └── manifest.webmanifest   # Metadata PWA ringan
├── src/
│   ├── content/               # Konten data-driven (JSON)
│   │   ├── archetypes.json    # Arketipe tokoh kunci, pool nama fiktif, trait
│   │   ├── calendar.json      # Kalender 48 minggu, musim, event Indonesia
│   │   ├── cases.json         # 30 kasus di 6 kategori + 3 rantai eskalasi
│   │   ├── titles.json        # 6 gelar Lampiran B + fallback
│   │   └── waTemplates.json   # Template pesan WA reaksi, gosip, hoaks, tutorial
│   ├── engine/                # Mesin simulasi murni TypeScript (0 import DOM/UI)
│   │   ├── cases.ts           # Seleksi kasus berbasis tag/prasyarat, Psukses, eskalasi
│   │   ├── contentLoader.ts   # Loader & validasi Zod untuk semua file JSON konten
│   │   ├── election.ts        # Perhitungan suara minggu ke-48 & penentuan gelar
│   │   ├── index.ts           # Public API engine
│   │   ├── initRun.ts         # Inisialisasi state awal Run (blok, 10 tokoh, faksi, Mgg 1)
│   │   ├── migration.ts       # versiSkema & fungsi migrasi state save
│   │   ├── politics.ts        # Faksi, lawan politik, suap/utang politik, aksi Grup WA
│   │   ├── rng.ts             # Mulberry32 seeded RNG
│   │   ├── schemas.ts         # Skema Zod & tipe TS (PRD 10.1 + field cadangan)
│   │   └── tick.ts            # Resolusi mingguan/bulanan, antrean konsekuensi, alasan
│   ├── storage/
│   │   └── saveManager.ts     # Auto-save IndexedDB + fallback localStorage + ekspor/impor
│   ├── sim/
│   │   ├── bots.ts            # 3 bot: acak, rakus-hemat, abaikan-semua
│   │   └── runSim.ts          # Skrip headless `npm run sim` (1000 seed)
│   ├── ui/
│   │   ├── components/
│   │   │   ├── BottomNav.svelte
│   │   │   ├── ElectionResultScreen.svelte
│   │   │   ├── FloatingDelta.svelte
│   │   │   ├── HeaderBar.svelte
│   │   │   ├── MenuModal.svelte
│   │   │   └── WeekSummaryModal.svelte
│   │   ├── tabs/
│   │   │   ├── GrupWaTab.svelte
│   │   │   ├── KasProyekTab.svelte
│   │   │   ├── LaporanTab.svelte
│   │   │   └── WargaTab.svelte
│   │   └── store.ts           # State reaktif Svelte yang membungkus engine & saveManager
│   ├── App.svelte
│   ├── app.css                # Tailwind CSS & tema buku catatan / stempel RT
│   └── main.ts
├── tests/
│   ├── cases.test.ts
│   ├── engine.test.ts
│   ├── politics.test.ts
│   ├── rng.test.ts
│   └── save.test.ts
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## 2. Keputusan Teknis

1. **Stack Utama:**
   - **TypeScript (`strict: true`) + Vite + Svelte + Tailwind CSS**: menghasilkan bundle sangat ringan (jauh di bawah batas 3 MB) dan responsif di perangkat mobile kelas menengah.
   - **Zod**: dipakai untuk mendefinisikan skema entitas (`Run`, `BlokWarga`, `TokohKunci`, `Relasi`, `Kasus`, `KonsekuensiTertunda`, `Proyek`, `Faksi`, `PesanWA`, `AlasanPerubahan`) sekaligus memvalidasi `src/content/*.json` saat build dan test.
   - **Vitest**: untuk unit test, tes determinisme, dan tes migrasi/save.
   - **tsx**: untuk menjalankan `src/sim/runSim.ts` (`npm run sim`) tanpa langkah kompilasi terpisah.
2. **Arsitektur Pure & Deterministik:**
   - Seluruh fungsi di `src/engine/` bersifat pure: menerima `(state, action)` dan mengembalikan `{ state, alasan[], deltas }` baru tanpa mutasi state lama dan tanpa menyentuh `window`, `document`, atau IndexedDB.
   - Semua keacakan melewati `Mulberry32` yang state-nya disimpan/diturunkan secara deterministik dari `seed` dan nomor minggu/aksi.
3. **Skema Data & Kesiapan Masa Depan:**
   - Penamaan entitas dan field mengikuti PRD 10.1 (`camelCase` Bahasa Indonesia).
   - Entitas `Run` langsung menyertakan `jabatan: "RT"`, `wilayahId: "rt-01"`, `riwayatJabatan: []`, `danaBantuan: { saldo: 0, jumlahPembelian: 0, mingguPembelianTerakhir: null }`, dan `bertandaBantuanDana: false`.
4. **Penyimpanan Lokal:**
   - `saveManager.ts` menggunakan `indexedDB` native (tanpa library eksternal besar) dengan fallback otomatis ke `localStorage` jika IndexedDB tidak tersedia.
   - Menyertakan `versiSkema` (dimulai dari `1`), `migrateSave()`, serta ekspor dan impor teks JSON tervalidasi Zod.
5. **UI Mobile-First & Aksesibilitas:**
   - Kontainer utama `max-w-[430px] min-w-[360px]` terpusat rapi di layar desktop.
   - Palet hangat bergaya buku catatan & stempel Pak RT (kertas krem, garis buku catatan, stempel terakota, tipografi jelas).
   - Opsi ukuran teks (`Normal` / `Besar`) dan indikator angka melayang (`+Rp500rb`, `-8 Kepercayaan`).

---

## 3. Urutan Pengerjaan (Bertahap & Commit Kecil)

1. **Tahap 1 — Skema & RNG:** Inisialisasi proyek Vite + Svelte + TS + Tailwind + Zod + Vitest, implementasi `rng.ts` (Mulberry32) dan `schemas.ts`, serta unit test RNG.
2. **Tahap 2 — Engine Inti & Tes:** Implementasi `initRun.ts`, `tick.ts` (loop 48 minggu, loop bulanan, kalender Indonesia, antrean konsekuensi, daftar alasan), plus tes tick dan tes determinisme.
3. **Tahap 3 — Mesin Kasus & Konten:** Implementasi `cases.ts`, `contentLoader.ts`, penulisan 30 kasus di 6 kategori + 3 rantai eskalasi di `src/content/*.json`, validasi Zod, dan unit test kasus/eskalasi.
4. **Tahap 4 — Politik, Faksi, Grup WA, & Pemilihan:** Implementasi `politics.ts` (3 faksi, 1 lawan politik, mekanik suap -> utang politik, Grup WA reaksi & aksi) dan `election.ts` (formula PRD 10.2 & 6 gelar Lampiran B), plus unit test.
5. **Tahap 5 — UI Shell & 4 Tab:** Implementasi `HeaderBar`, `BottomNav` (4 tab: Laporan, Grup WA, Warga, Kas & Proyek minimal), tutorial Minggu 1, indikator melayang, modal ringkasan minggu, menu pengaturan, dan layar hasil akhir pemilihan.
6. **Tahap 6 — Integrasi Save:** Implementasi `saveManager.ts` (IndexedDB + fallback `localStorage`, auto-save tiap selesai minggu, ekspor/impor JSON) dan `migration.ts` + unit test save & migrasi.
7. **Tahap 7 — Simulasi Headless & Kalibrasi Balancing:** Implementasi 3 bot (`acak`, `rakus-hemat`, `abaikan-semua`) dan `npm run sim` (1000 seed), lalu tuning parameter ekonomi/pemilihan hingga mencapai target win-rate (<5% abaikan-semua, 20–40% acak, 50–70% rakus-hemat) dan waktu resolusi < 50 ms/minggu.
8. **Tahap 8 — Dokumentasi & Verifikasi Akhir:** Penulisan `README.md` (cara install, dev, test, sim), pengecekan `npm run build` dan `npm test`, serta laporan akhir.
