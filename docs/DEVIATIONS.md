# Catatan Penyimpangan & Kalibrasi dari PRD

Tidak ada penyimpangan terhadap stack yang diminta (TypeScript strict, Vite, Svelte, Tailwind CSS, Zod, Vitest, IndexedDB + fallback `localStorage`). Berikut catatan penyesuaian cakupan M0–M1 dan kalibrasi:

1. **Lokasi Dokumen PRD:** Instruksi merujuk `docs/PRD.md`, sedangkan file sumber di repositori adalah `PRD Ketua RT Simulator v0.3.pdf` di direktori root. Seluruh implementasi merujuk langsung pada PDF tersebut.
2. **Jumlah Kasus & Gelar Fallback (Cakupan M1):**
   - `src/content/cases.json` memuat **35 kasus** (31 kasus reguler + 4 kasus lanjutan dalam 3 rantai eskalasi) di 6 kategori.
   - `src/content/titles.json` memuat **6 gelar contoh Lampiran B** ditambah **2 gelar fallback** (`Ketua RT Bertahan` dan `Ketua RT Terdepak`) agar run yang tidak memenuhi kondisi ekstrem tetap mendapatkan gelar yang valid.
3. **Proyek Dummy Minimal di Tab Kas & Proyek:** Sesuai instruksi M1, sistem pembangunan 20 proyek penuh ditunda ke M2; tab `Kas & Proyek` menampilkan pratinjau rencana proyek minimal (`segera_hadir_m2`).
4. **Kalibrasi Ekonomi & Pemilihan (PRD 10.2):**
   - Biaya rutin bulanan diset ke `Rp1.950.000` (Hansip `Rp950.000`, Sampah `Rp650.000`, Perawatan `Rp350.000`) dengan iuran per KK `Rp32.000 + rataEkonomi * 250` agar kas tidak membengkak berlebihan saat bermain acak dan tetap defisit jika warga diabaikan.
   - Penalti pemilihan (`PenaltiSkandal/Lawan`) dikalibrasi (`5` poin per utang politik aktif/dipenuhi, `2` poin jika ditolak, `2.5` per hoaks dibiarkan, ditambah tekanan lawan politik) untuk mencapai target win-rate simulasi 1000 seed.
5. **Peta 2D Isometrik Dipercepat dari Update 1.2:**
   - Sesuai permintaan eksplisit pemilik produk, tampilan utama menggunakan Canvas 2D isometrik penuh layar (pan/zoom, 4 blok wilayah, pin kasus aktif, dan panel HUD/tab mengambang) mengikuti arah visual PRD Bagian 8.1.
