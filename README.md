# Ketua RT Simulator (Prototipe M0 & M1)

> *Jadi RT itu gampang. Yang susah itu warganya.*

Game simulasi manajemen sosial bertema Indonesia berbasis browser (mobile-first PWA) dengan gaya antarmuka buku catatan dan stempel Pak RT.

## Prasyarat
- Node.js 20+ (diuji pada Node v26.10.0)
- npm 10+

## Cara Menjalankan Secara Lokal

1. **Install dependensi:**
   ```bash
   npm install
   ```

2. **Jalankan server pengembangan (browser):**
   ```bash
   npm run dev
   ```
   Buka URL lokal yang tampil di terminal (mode tampilan mobile 360–430 px).

3. **Build produksi:**
   ```bash
   npm run build
   ```

## Pengujian & Simulasi Balancing

- **Unit test & tes determinisme/save (Vitest):**
  ```bash
  npm test
  ```
- **Typecheck TypeScript (`strict: true`):**
  ```bash
  npm run typecheck
  ```
- **Simulasi headless 1000 seed × 3 bot (`abaikan-semua`, `acak`, `rakus-hemat`):**
  ```bash
  npm run sim
  ```

## Struktur Utama
- `src/engine/` — Mesin simulasi murni TypeScript (deterministik, Mulberry32, tanpa import DOM/UI).
- `src/content/` — Konten data-driven JSON tervalidasi Zod (`cases.json`, `archetypes.json`, `calendar.json`, `titles.json`, `waTemplates.json`).
- `src/storage/` — Auto-save IndexedDB (fallback `localStorage`), migrasi skema, serta ekspor/impor JSON.
- `src/ui/` — Komponen Svelte + Tailwind CSS mobile-first (4 tab: Laporan, Grup WA, Warga, Kas & Proyek).
- `src/sim/` — Bot dan skrip simulasi headless untuk balancing.
