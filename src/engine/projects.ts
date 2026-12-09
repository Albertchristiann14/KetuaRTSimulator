import { createRng } from './rng';
import { AlasanPerubahan, KonsekuensiTertunda, Run } from './schemas';

export function hitungBonusProyekSukses(run: Run): number {
  let total = 0;
  for (const p of run.proyek) {
    if (p.status === 'selesai' && p.efek?.bonusSukses) {
      total += p.efek.bonusSukses;
    }
  }
  return Math.min(0.12, Number(total.toFixed(3)));
}

export function mulaiProyek(
  state: Run,
  proyekId: string
): { run: Run; perubahan: AlasanPerubahan[]; pesan: string } {
  const idx = state.proyek.findIndex((p) => p.id === proyekId);
  if (idx === -1) {
    throw new Error(`Proyek "${proyekId}" tidak ditemukan.`);
  }

  const p = state.proyek[idx];
  if (p.status !== 'tersedia') {
    throw new Error(`Proyek "${p.nama}" tidak dapat dimulai (status: ${p.status}).`);
  }
  if (p.minReputasiRW !== undefined && state.reputasiRW < p.minReputasiRW) {
    throw new Error(`Reputasi RW minimal ${p.minReputasiRW} untuk memulai "${p.nama}".`);
  }
  if (state.energi < p.biayaEnergi) {
    throw new Error(`Energi tidak cukup (butuh ${p.biayaEnergi}, tersisa ${state.energi}).`);
  }
  if (state.kas < p.biayaKas) {
    throw new Error(`Kas RT tidak cukup (butuh Rp${p.biayaKas.toLocaleString('id-ID')}).`);
  }

  const proyekBaru = state.proyek.map((item, i) =>
    i === idx ? { ...item, status: 'berjalan' as const, progres: 0 } : { ...item }
  );

  const perubahan: AlasanPerubahan[] = [
    {
      sumberDaya: 'kas',
      delta: -p.biayaKas,
      alasan: `Memulai proyek "${p.nama}"`,
    },
  ];
  if (p.biayaEnergi > 0) {
    perubahan.push({
      sumberDaya: 'energi',
      delta: -p.biayaEnergi,
      alasan: `Koordinasi proyek "${p.nama}"`,
    });
  }

  return {
    run: {
      ...state,
      kas: state.kas - p.biayaKas,
      energi: state.energi - p.biayaEnergi,
      proyek: proyekBaru,
    },
    perubahan,
    pesan: `Proyek "${p.nama}" dimulai! Estimasi selesai ${p.durasiMinggu} minggu.`,
  };
}

/**
 * M2 Korupsi: Mark-up nota / dana fiktif untuk menambah kas cepat,
 * namun meningkatkan risiko Audit RW & skandal di antreanKonsekuensi.
 */
export function gelapkanKasRT(state: Run): {
  run: Run;
  perubahan: AlasanPerubahan[];
  pesan: string;
} {
  if (state.energi < 1) {
    throw new Error('Energi tidak cukup (butuh 1 Energi).');
  }

  const rng = createRng(state.rngState);
  const nominal = 550_000;
  const tunda = rng.int(3, 6);
  const mingguAudit = Math.min(47, state.mingguKe + tunda);
  const keBerapa = state.jumlahPenggelapan + 1;

  const auditItem: KonsekuensiTertunda = {
    id: `audit_rw_m${state.mingguKe}_${keBerapa}`,
    mingguEksekusi: mingguAudit,
    sumberKasusId: 'penggelapan_kas',
    tipe: 'audit_rw',
    payload: {
      judul: 'Audit Mendadak Bendahara RW',
      deskripsi: 'RW memeriksa kecocokan nota operasional dan kas RT 01.',
    },
  };

  const perubahan: AlasanPerubahan[] = [
    {
      sumberDaya: 'kas',
      delta: nominal,
      alasan: 'Mark-up laporan nota operasional RT (berisiko audit RW)',
    },
    {
      sumberDaya: 'energi',
      delta: -1,
      alasan: 'Mengatur pembukuan ganda',
    },
  ];

  return {
    run: {
      ...state,
      rngState: rng.getState(),
      kas: state.kas + nominal,
      energi: state.energi - 1,
      jumlahPenggelapan: keBerapa,
      skorGaya: {
        ...state.skorGaya,
        oportunis: state.skorGaya.oportunis + 3,
      },
      antreanKonsekuensi: [...state.antreanKonsekuensi, auditItem],
    },
    perubahan,
    pesan: `Dana taktis +Rp${nominal.toLocaleString('id-ID')} masuk ke Kas. Hati-hati potensi Audit RW!`,
  };
}
