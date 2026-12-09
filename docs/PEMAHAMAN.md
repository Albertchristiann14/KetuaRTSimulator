# Pemahaman Produk: Ketua RT Simulator (Cakupan M0 & M1)

Dokumen ini disusun berdasarkan pembacaan menyeluruh terhadap `PRD Ketua RT Simulator v0.3.pdf` (halaman 1–22, termasuk Lampiran A, B, dan C) serta instruksi cakupan M0 dan M1.

---

## (a) Ringkasan Game (10 Kalimat)

1. **Ketua RT Simulator** adalah game simulasi manajemen sosial bertema keseharian Indonesia berbasis browser (mobile-first PWA) dengan antarmuka bergaya HP dan buku catatan Pak RT.
2. Pemain berperan sebagai Ketua RT baru yang menang tipis dan harus mengelola lingkungan selama satu periode penuh selama 12 bulan atau 48 minggu in-game hingga pemilihan ulang tiba.
3. Setiap minggu, pemain menyeimbangkan empat sumber daya utama: Kas RT, Kepercayaan Warga, Energi mingguan yang terbatas, dan Reputasi RW/Kelurahan.
4. Warga disimulasikan dalam model dua lapis, yakni 3–4 blok populasi agregat dan 10 tokoh kunci berarketipe yang memiliki sifat, loyalitas, suasana hati, relasi, serta memori atas keputusan pemain.
5. Setiap giliran menghadirkan kasus berbasis tag dan prasyarat kondisi di enam kategori yang memaksa pemain memilih opsi berbiaya energi atau kas dengan hasil probabilistik.
6. Keputusan yang tertunda atau salah ditangani dapat masuk ke antrean konsekuensi tertunda dan memicu rantai eskalasi masalah yang lebih mahal beberapa minggu kemudian.
7. Pemain dapat menerima dana pelicin atau suap untuk menambah Kas RT secara instan, namun hal itu menciptakan utang politik yang akan ditagih di kemudian hari.
8. Dinamika sosial diperkuat oleh tiga faksi warga, satu lawan politik utama, serta Grup WhatsApp RT yang bereaksi otomatis terhadap kebijakan dan gosip lingkungan.
9. Seluruh simulasi berjalan secara deterministik di sisi klien menggunakan seeded RNG (Mulberry32) sehingga setiap run dapat direproduksi dan diaudit penyebab perubahan angkanya.
10. Pada minggu ke-48, pemilihan ulang menentukan kemenangan pemain berdasarkan kepuasan blok, dukungan faksi, pengaruh tokoh kunci, dan penalti skandal, lalu menganugerahkan gelar kepemimpinan.

---

## (b) Daftar Fitur yang Masuk Cakupan Tugas Ini (M0 & M1)

1. **Loop Waktu & Kalender Indonesia (PRD 6.3–6.5, 7.1 P0)**
   - Sistem giliran 48 minggu (12 bulan × 4 minggu) dengan tombol **Akhiri Minggu**.
   - Kalender Indonesia (musim hujan/kemarau, Ramadan, Lebaran, 17 Agustus, awal tahun ajaran, Natal, Tahun Baru) dengan efek musiman ringan yang berdampak langsung.
   - Loop bulanan setiap minggu ke-4: pemasukan iuran warga (termasuk tunggakan bila ekonomi/kepercayaan rendah), pemotongan biaya operasional rutin (hansip, petugas sampah, perawatan), laporan kas bulanan, dan 1 Agenda Rutin.
   - Minggu ke-1 berfungsi sebagai tutorial interaktif singkat lewat pesan pertama di Grup WA dan 1 kasus ringan (tanpa dinding teks).

2. **Empat Sumber Daya Utama & Transparansi Perubahan (PRD 5.6, 6.2)**
   - `kas` (Kas RT dalam Rupiah), `kepercayaan` (0–100), `energi` / `energiMaks` (4–5 poin per minggu), dan `reputasiRW` (0–100).
   - Setiap perubahan angka menghasilkan daftar alasan yang jelas untuk ringkasan akhir minggu dan indikator angka melayang di UI.

3. **Simulasi Warga Model 2 Lapis (PRD 7.2 P0)**
   - **Lapisan 1 (`BlokWarga`)**: 3–4 blok warga (40–120 warga total) dengan `jumlahKK`, `rataEkonomi`, `kepatuhanIuran`, `tingkatKeamanan`, `tingkatKebersihan`, dan `kepuasan`.
   - **Lapisan 2 (`TokohKunci`)**: 10 tokoh kunci dari arketipe inti dengan nama fiktif, avatar, kombinasi trait (`sabar`, `pemarah`, `pelit`, `kepo`, `cari muka`), `loyalitas`, `mood`, `peranSosial`, `memori[]`, dan graf `Relasi` (`akrab`, `rival`, `kerabat`, `utang`).

4. **Mesin Kasus, Eskalasi, & Antrean Konsekuensi (PRD 7.4 P0, Lampiran A)**
   - Mesin kasus data-driven berbasis tag dan prasyarat kondisi.
   - 30 kasus unik di 6 kategori (`sosial`, `keamanan`, `lingkungan`, `administrasi`, `kesehatan`, `budaya_agama`), masing-masing dengan 3–4 opsi tindakan, biaya energi/kas, dan hasil probabilistik (`Psukses`).
   - 3 rantai eskalasi 2–3 tahap dan antrean `antreanKonsekuensi[]` yang dieksekusi 2–6 minggu kemudian.

5. **Ekonomi & Suap sebagai Utang Politik (PRD 7.3 P0)**
   - Arus kas masuk/keluar, mekanik tunggakan iuran, dan 1 mekanik suap/dana pelicin yang menambah Kas RT namun mencatat `utangPolitik[]` serta menjadwalkan penagihan di `antreanKonsekuensi[]`.

6. **Politik, Faksi, Lawan Politik, & Grup WA Dasar (PRD 7.6 P0, 7.7 P0)**
   - 3 Faksi Inti (Sesepuh & Tradisionalis, Anak Muda & Pekerja, Pendatang & Penghuni Kos).
   - 1 Lawan Politik Utama (`isLawanPolitik`) yang menyindir di Grup WA dan menggalang suara menjelang akhir periode.
   - RW/Kelurahan sebagai pemberi teguran saat krisis atau dukungan insidental.
   - Grup WA RT dengan feed reaksi otomatis, badge notifikasi merah, dan interaksi terbatas 1–2 aksi per minggu (Beri Pengumuman, Klarifikasi Hoaks, Sindir Halus/Cairkan Suasana, Biarkan).

7. **Pemilihan Ulang & Layar Hasil Akhir (PRD 6.5, 10.2, Lampiran B)**
   - Perhitungan suara minggu ke-48 sesuai formula PRD 10.2.
   - Layar hasil akhir dengan 6 gelar contoh dari Lampiran B (plus fallback gelar netral agar setiap akhir run selalu memiliki gelar yang valid).

8. **Fondasi Teknis, Skema Masa Depan, & Pengujian (PRD 9, 10.1)**
   - Mesin simulasi murni TypeScript di `src/engine` tanpa import DOM/UI, deterministik dengan Mulberry32.
   - Konten JSON di `src/content/*.json` tervalidasi Zod saat build/test.
   - Entitas `Run` sudah menyiapkan field `jabatan`, `wilayahId`, `riwayatJabatan[]`, `danaBantuan`, dan `bertandaBantuanDana` dengan nilai awal default (tanpa logika fiturnya).
   - Auto-save ke IndexedDB (fallback `localStorage`), `versiSkema`, fungsi migrasi, serta ekspor & impor save JSON.
   - UI mobile-first (360–430 px) gaya buku catatan dan stempel RT, header tetap, 4 tab navigasi bawah (Proyek minimal/dummy), opsi ukuran teks.
   - Unit test Vitest (RNG, tick, eskalasi, konsekuensi, utang politik, pemilihan, determinisme, save/migrasi) dan skrip simulasi headless `npm run sim` (1000 seed × 3 bot).

---

## (c) Daftar Fitur yang SENGAJA DITUNDA

1. **Sistem Proyek Lingkungan Penuh & Event Besar Penuh (PRD 7.4, 7.5 — M2/M3):** 20–25 proyek pembangunan dan 3–4 Event Besar (banjir besar, wabah DBD masif, gelombang maling, konflik lahan). Di M1 tab Kas & Proyek hanya menampilkan arus kas, catatan utang politik, dan daftar proyek dummy minimal.
2. **Ekspansi Konten Rilis 1.0 (PRD 7.8, 7.9, 11 — M2–M4):** Penambahan 90 kasus menuju 120 kasus, 12–17 rantai eskalasi tambahan, 4 Latar Belakang Awal beserta perk pasif lengkap, 25–30 gelar lengkap, dan ekspor Share Card PNG.
3. **Update 1.1 (Fondasi Online & Monetisasi — PRD 7.10, 7.11):** Akun anonim, ID publik, Daftar Teman (read-only), Snapshot Wilayah, saldo Diamond, top up Saweria & webhook, Toko Gaya, Toko Dana & logika Dana Bantuan, Daily Challenge, Leaderboard, serta backend apa pun.
4. **Update 1.2 (PRD 7.8, 7.9, 8.1):** Peta isometrik 2D Canvas, Variasi Tipe RT (Gang Padat, Komplek Elit, Pinggir Sungai), Sistem Staf & Delegasi, Skill tree, Mode Sandbox & Hardcore.
5. **Update 2.0 (PRD 7.12):** Jenjang karier (RW, Lurah/Kades, Camat, Anggota Dewan), Mode Warisan, sinkronisasi save lintas perangkat.

---

## (d) Ambiguitas / Kontradiksi di PRD dan Asumsi yang Diambil

1. **Nama & Lokasi File PRD:** Instruksi merujuk pada `docs/PRD.md`, sedangkan di repositori hanya terdapat `PRD Ketua RT Simulator v0.3.pdf` di direktori root.
   - *Asumsi:* `PRD Ketua RT Simulator v0.3.pdf` adalah sumber kebenaran yang dimaksud. File PDF dibiarkan utuh di root.
2. **Jumlah Kasus pada Cakupan Ini:** PRD 7.4 (P0) menyebut minimal 120 kasus, M0 menyebut 15 kasus uji, dan M1 serta instruksi menyebut 30 kasus + 3 rantai eskalasi.
   - *Asumsi:* Mengikuti instruksi cakupan M0–M1: disediakan 30 kasus unik di 6 kategori + 3 rantai eskalasi (2–3 tahap).
3. **Status Sistem Proyek & Event Besar di M1:** PRD 7.4 & 7.5 memberi label P0, tetapi Bagian 12 menempatkan proyek di M2 dan Event Besar di M3, serta instruksi menyatakan proyek di tab Kas & Proyek boleh dummy minimal.
   - *Asumsi:* Skema `Proyek` disiapkan, namun di UI/engine M1 hanya ada tampilan proyek dummy minimal tanpa mekanik pembangunan penuh atau Event Besar.
4. **Latar Belakang Awal & Gaya Kepemimpinan (`skorGaya`):** PRD 7.8 menandai keduanya sebagai P0, namun Bagian 12 menempatkannya di M3. Sementara itu, `Run` di 10.1 memiliki `skorGaya` dan Lampiran B memakai gaya kepemimpinan ("Tegas atau Otoriter", "Idealis") untuk menentukan gelar akhir.
   - *Asumsi:* `skorGaya` (`bijak`, `populis`, `tegas`, `oportunis`, `idealis`) dilacak di `Run` dan berubah sesuai opsi kasus agar 6 gelar Lampiran B bekerja akurat; `latarPemain` diset ke nilai default `"warga_biasa"` tanpa perk kompleks dulu.
5. **Detail Formula 10.2 (Bobot & Ambang Pemilihan):** Formula `Psukses`, `ΔLoyalitas`, dan `SuaraPemain` di PRD 10.2 belum menyebutkan nilai konstanta bobot (`w1, w2, w3`), definisi pasti `PengaruhTokohKunci` serta `PenaltiSkandal/Lawan`, dan ambang menang pemilihan.
   - *Asumsi:* `KepuasanBlok` = rata-rata tertimbang kepuasan blok berdasar `jumlahKK`; `RataDukunganFaksi` = rata-rata dukungan 3 faksi; `PengaruhTokohKunci` = rata-rata loyalitas 10 tokoh kunci; `PenaltiSkandal/Lawan` = penalti dari utang politik yang belum/gagal ditunaikan dan pengaruh lawan politik; pemain menang bila `SuaraPemain >= 50`. Konstanta akan dituning melalui simulasi 1000 seed.
6. **Biaya & Batas Aksi Grup WA (PRD 7.6):** PRD menyebut 1–2 aksi per minggu dan risiko hoaks berlarut, tanpa angka pasti.
   - *Asumsi:* Maksimal 2 aksi WA per minggu. Aksi Klarifikasi Hoaks memakai 1 Energi; Beri Pengumuman dan Sindir Halus memakai 1 Energi (atau gratis terbatas); Biarkan memakai 0 Energi. Hoaks yang dibiarkan lebih dari 2 minggu menurunkan kepercayaan dan dapat memicu kasus lanjutan.
7. **Kondisi Fallback Gelar Akhir (Lampiran B):** Ke-6 gelar Lampiran B memiliki syarat spesifik (mis. kepercayaan >= 80, atau gaya Tegas/Otoriter, atau Idealis). Ada kemungkinan run berakhir menang atau kalah tanpa memenuhi salah satu dari 6 syarat spesifik tersebut.
   - *Asumsi:* Keenam gelar Lampiran B diprioritaskan pengecekannya terlebih dahulu, dan disediakan 2 gelar fallback ("Ketua RT Bertahan" untuk menang netral, "Ketua RT Lengser" untuk kalah netral) agar setiap akhir run selalu menghasilkan gelar.
