import {
  akhiriMingguRun,
  buatRunBaru,
  createRng,
  getCasesContent,
  mulaiProyek,
  responPesanWA,
  Run,
  selesaikanKasusRun,
  selesaikanTagihanSuap,
} from '../engine';

export type BotType = 'acak' | 'rakus-hemat' | 'abaikan-semua';

export interface SimRunMetrics {
  menang: boolean;
  suaraPemain: number;
  gelarId: string;
  gelarNama: string;
  terimaSuap: boolean;
  kasPerBulan: number[];
  kasusDiabaikan: Record<string, number>;
  totalTickMs: number;
}

const casesPool = getCasesContent();

export function playBotRun(seed: string, bot: BotType): SimRunMetrics {
  let run: Run = buatRunBaru(seed);
  const botRng = createRng(`${seed}-bot-${bot}`);
  const kasPerBulan: number[] = [];
  const kasusDiabaikan: Record<string, number> = {};
  let totalTickMs = 0;

  for (let w = 1; w <= 48; w++) {
    if (bot !== 'abaikan-semua') {
      // 1. Tangani tagihan suap jika ada
      for (const utangId of [...run.tagihanSuapMenunggu]) {
        const penuhi = bot === 'acak' ? botRng.chance(0.5) : false;
        run = selesaikanTagihanSuap(run, utangId, penuhi).run;
      }

      // 2. Tangani hoaks/pesan WA bila energi cukup
      for (const msg of [...run.pesanWA]) {
        if (run.aksiWATersisa <= 0 || run.energi < 1) break;
        if (msg.statusRespon !== 'belum') continue;

        if (bot === 'acak') {
          const aksi = botRng.pick(['klarifikasi', 'sindir_halus', 'biarkan'] as const);
          run = responPesanWA(run, msg.id, aksi).run;
        } else if (bot === 'rakus-hemat' && msg.hoaksAktif) {
          run = responPesanWA(run, msg.id, 'klarifikasi').run;
        }
      }

      // 3. Tangani kasus aktif
      for (const ka of [...run.kasusAktif]) {
        if (ka.status !== 'menunggu') continue;
        const def = casesPool.find((c) => c.id === ka.kasusId);
        if (!def) continue;

        const opsiTerjangkau = def.opsi.filter(
          (o) => o.biayaEnergi <= run.energi && (o.biayaKas <= 0 || run.kas >= o.biayaKas)
        );
        if (opsiTerjangkau.length === 0) continue;

        if (bot === 'acak') {
          const dipilih = botRng.pick(opsiTerjangkau);
          run = selesaikanKasusRun(run, def.id, dipilih.id).run;
        } else if (bot === 'rakus-hemat') {
          // Ambil suap hanya jika kas menipis (<1.5jt), selain itu pilih opsi non-tunda dengan rasio manfaat/biaya terbaik
          const nonTunda = opsiTerjangkau.filter((o) => !o.adalahTunda);
          const kandidat = nonTunda.length > 0 ? nonTunda : opsiTerjangkau;
          const suap = kandidat.find((o) => o.adalahSuap);
          if (suap && run.utangPolitik.length < 2 && (run.kas < 2_400_000 || botRng.chance(0.4))) {
            run = selesaikanKasusRun(run, def.id, suap.id).run;
          } else {
            const nonSuap = kandidat.filter((o) => !o.adalahSuap);
            const pool = nonSuap.length > 0 ? nonSuap : kandidat;
            pool.sort(
              (a, b) =>
                a.biayaKas - b.biayaKas ||
                b.dasarPeluangSukses - a.dasarPeluangSukses ||
                a.biayaEnergi - b.biayaEnergi
            );
            run = selesaikanKasusRun(run, def.id, pool[0].id).run;
          }
        }
      }
      // 4. Sisa energi & kas surplus dipakai rakus-hemat untuk membangun proyek murah
      if (bot === 'rakus-hemat' && run.kas >= 2_200_000 && run.energi >= 1) {
        const pMurah = run.proyek.find(
          (p) =>
            p.status === 'tersedia' &&
            p.biayaKas <= 950_000 &&
            p.biayaEnergi <= run.energi &&
            (p.minReputasiRW === undefined || run.reputasiRW >= p.minReputasiRW)
        );
        if (pMurah) {
          run = mulaiProyek(run, pMurah.id).run;
        }
      }
    }

    // Catat kasus yang masih menunggu sebelum akhiriMinggu (akan dihitung diabaikan)
    for (const ka of run.kasusAktif) {
      if (ka.status === 'menunggu') {
        kasusDiabaikan[ka.kasusId] = (kasusDiabaikan[ka.kasusId] ?? 0) + 1;
      }
    }

    const t0 = performance.now();
    const res = akhiriMingguRun(run);
    totalTickMs += performance.now() - t0;
    run = res.run;

    if (w % 4 === 0) {
      kasPerBulan.push(run.kas);
    }
  }

  const hasil = run.hasilPemilihan!;
  return {
    menang: hasil.menang,
    suaraPemain: hasil.suaraPemain,
    gelarId: hasil.gelarId,
    gelarNama: hasil.gelarNama,
    terimaSuap: run.utangPolitik.length > 0,
    kasPerBulan,
    kasusDiabaikan,
    totalTickMs,
  };
}
