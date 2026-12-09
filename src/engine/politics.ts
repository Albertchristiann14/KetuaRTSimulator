import { getWaTemplatesContent } from './contentLoader';
import { RngStream } from './rng';
import { PesanWA, Run } from './schemas';
import { clamp } from './tick';

export function buatPesanWABaru(run: Run, rng: RngStream): PesanWA[] {
  const templates = getWaTemplatesContent();
  const pesanBaru: PesanWA[] = [];

  const siGosip = run.tokohKunci.find((t) => t.arketipe === 'Si Gosip') ?? run.tokohKunci[0];
  const lawan = run.tokohKunci.find((t) => t.isLawanPolitik) ?? run.tokohKunci[1];
  const tokohAcak = rng.pick(run.tokohKunci);

  // 1. Pesan reaksi kondisi utama (keluhan / pujian / gosip)
  if (run.kepercayaan >= 65 && rng.chance(0.55)) {
    pesanBaru.push({
      id: `wa_m${run.mingguKe}_1`,
      minggu: run.mingguKe,
      pengirimId: tokohAcak.id,
      namaPengirim: tokohAcak.nama,
      tipe: 'pujian',
      teks: rng.pick(templates.pujian),
      statusRespon: 'info',
      hoaksAktif: false,
    });
  } else if (run.kepercayaan < 45 || rng.chance(0.4)) {
    pesanBaru.push({
      id: `wa_m${run.mingguKe}_1`,
      minggu: run.mingguKe,
      pengirimId: tokohAcak.id,
      namaPengirim: tokohAcak.nama,
      tipe: 'keluhan',
      teks: rng.pick(templates.keluhan),
      statusRespon: 'belum',
      hoaksAktif: false,
    });
  } else {
    pesanBaru.push({
      id: `wa_m${run.mingguKe}_1`,
      minggu: run.mingguKe,
      pengirimId: siGosip.id,
      namaPengirim: siGosip.nama,
      tipe: 'gosip',
      teks: rng.pick(templates.gosip),
      statusRespon: 'info',
      hoaksAktif: false,
    });
  }

  // 2. Peluang muncul hoaks atau sindiran lawan politik
  if (run.bulan >= 8 && rng.chance(0.45)) {
    pesanBaru.push({
      id: `wa_m${run.mingguKe}_2`,
      minggu: run.mingguKe,
      pengirimId: lawan.id,
      namaPengirim: `${lawan.nama} (Lawan Politik)`,
      tipe: 'gosip',
      teks: rng.pick(templates.sindiranLawan),
      statusRespon: 'belum',
      hoaksAktif: false,
    });
  } else if (rng.chance(0.24)) {
    pesanBaru.push({
      id: `wa_m${run.mingguKe}_2`,
      minggu: run.mingguKe,
      pengirimId: siGosip.id,
      namaPengirim: siGosip.nama,
      tipe: 'hoaks',
      teks: rng.pick(templates.hoaks),
      statusRespon: 'belum',
      hoaksAktif: true,
    });
  }

  return pesanBaru;
}

export function responPesanWA(
  state: Run,
  pesanId: string,
  aksi: 'klarifikasi' | 'sindir_halus' | 'biarkan'
): { run: Run; pesanHasil: string } {
  const idx = state.pesanWA.findIndex((p) => p.id === pesanId);
  if (idx === -1) {
    throw new Error(`Pesan WA "${pesanId}" tidak ditemukan.`);
  }
  const msg = state.pesanWA[idx];
  if (msg.statusRespon !== 'belum') {
    throw new Error('Pesan ini sudah ditanggapi.');
  }

  if (aksi === 'biarkan') {
    const pesanWA = state.pesanWA.map((p, i) =>
      i === idx ? { ...p, statusRespon: 'dibiarkan' as const } : p
    );
    return {
      run: { ...state, pesanWA },
      pesanHasil: 'Pesan dibiarkan berlalu di grup.',
    };
  }

  if (state.aksiWATersisa <= 0) {
    throw new Error('Batas interaksi Grup WA minggu ini sudah habis (maks 2 aksi).');
  }
  if (state.energi < 1) {
    throw new Error('Energi tidak cukup untuk merespons Grup WA (butuh 1 Energi).');
  }

  const deltaKepercayaan = aksi === 'klarifikasi' ? (msg.hoaksAktif ? 4 : 2) : 2;
  const statusBaru = aksi === 'klarifikasi' ? ('diklarifikasi' as const) : ('disindir' as const);

  const faksi = state.faksi.map((f) => ({
    ...f,
    dukungan: clamp(f.dukungan + (aksi === 'klarifikasi' ? 2 : 1), 0, 100),
  }));

  const pesanBalasan: PesanWA = {
    id: `wa_rt_${state.mingguKe}_${Date.now() % 10000}`,
    minggu: state.mingguKe,
    pengirimId: 'ketua_rt',
    namaPengirim: 'Pak RT (Kamu)',
    tipe: 'pengumuman',
    teks:
      aksi === 'klarifikasi'
        ? `Klarifikasi resmi RT: Info tersebut tidak benar ya Bapak/Ibu. Data dan nota selalu terbuka di balai.`
        : `Hehe santai dulu warga, jangan langsung panas ya. Yuk ngopi bareng biar adem ☕`,
    statusRespon: 'info',
    hoaksAktif: false,
  };

  const pesanWA = state.pesanWA.map((p, i) =>
    i === idx ? { ...p, statusRespon: statusBaru, hoaksAktif: false } : p
  );
  pesanWA.push(pesanBalasan);

  return {
    run: {
      ...state,
      energi: state.energi - 1,
      aksiWATersisa: state.aksiWATersisa - 1,
      kepercayaan: clamp(state.kepercayaan + deltaKepercayaan, 0, 100),
      faksi,
      pesanWA: pesanWA.slice(-40),
    },
    pesanHasil:
      aksi === 'klarifikasi'
        ? `Klarifikasi terkirim (+${deltaKepercayaan} Kepercayaan).`
        : `Suasana grup berhasil dicairkan (+${deltaKepercayaan} Kepercayaan).`,
  };
}

export function kirimPengumumanWA(
  state: Run,
  teks: string,
  targetFaksiId?: string
): { run: Run; pesanHasil: string } {
  if (state.aksiWATersisa <= 0) {
    throw new Error('Batas interaksi Grup WA minggu ini sudah habis.');
  }
  if (state.energi < 1) {
    throw new Error('Energi tidak cukup untuk membuat pengumuman (butuh 1 Energi).');
  }

  const faksi = state.faksi.map((f) => {
    if (!targetFaksiId || f.id === targetFaksiId) {
      return { ...f, dukungan: clamp(f.dukungan + (targetFaksiId ? 3 : 1), 0, 100) };
    }
    return f;
  });

  const baru: PesanWA = {
    id: `wa_ann_${state.mingguKe}_${state.pesanWA.length + 1}`,
    minggu: state.mingguKe,
    pengirimId: 'ketua_rt',
    namaPengirim: 'Pak RT (Kamu)',
    tipe: 'pengumuman',
    teks,
    statusRespon: 'info',
    hoaksAktif: false,
  };

  return {
    run: {
      ...state,
      energi: state.energi - 1,
      aksiWATersisa: state.aksiWATersisa - 1,
      kepercayaan: clamp(state.kepercayaan + 2, 0, 100),
      faksi,
      pesanWA: [...state.pesanWA, baru].slice(-40),
    },
    pesanHasil: 'Pengumuman resmi dikirim ke Grup WA (+2 Kepercayaan).',
  };
}

export function selesaikanTagihanSuap(
  state: Run,
  utangId: string,
  penuhiTuntutan: boolean
): { run: Run; pesanHasil: string } {
  const utangIdx = state.utangPolitik.findIndex((u) => u.id === utangId && u.status === 'aktif');
  if (utangIdx === -1) {
    throw new Error(`Utang politik "${utangId}" tidak ditemukan atau sudah diselesaikan.`);
  }

  const utang = state.utangPolitik[utangIdx];
  const utangPolitik = state.utangPolitik.map((u, i) =>
    i === utangIdx
      ? { ...u, status: penuhiTuntutan ? ('dipenuhi' as const) : ('ditolak' as const) }
      : u
  );
  const tagihanSuapMenunggu = state.tagihanSuapMenunggu.filter((id) => id !== utangId);

  let kepercayaan = state.kepercayaan;
  let reputasiRW = state.reputasiRW;
  const blokWarga = state.blokWarga.map((b) => ({ ...b }));
  const tokohKunci = state.tokohKunci.map((t) => ({ ...t }));

  if (penuhiTuntutan) {
    kepercayaan = clamp(kepercayaan - 6, 0, 100);
    reputasiRW = clamp(reputasiRW - 4, 0, 100);
    for (const b of blokWarga) {
      b.kepuasan = clamp(b.kepuasan - 4, 0, 100);
    }
  } else {
    kepercayaan = clamp(kepercayaan + 3, 0, 100);
    for (const t of tokohKunci) {
      if (t.arketipe === 'Juragan Kos' || t.arketipe === 'Kontraktor' || t.arketipe === 'Warga Sultan') {
        t.loyalitas = clamp(t.loyalitas - 6, 0, 100);
      }
    }
  }

  return {
    run: {
      ...state,
      kepercayaan,
      reputasiRW,
      blokWarga,
      tokohKunci,
      utangPolitik,
      tagihanSuapMenunggu,
    },
    pesanHasil: penuhiTuntutan
      ? `Kamu memenuhi tuntutan ${utang.pemberi}. Warga curiga (-6 Kepercayaan, -4 Reputasi RW).`
      : `Kamu menolak tuntutan ${utang.pemberi}. Warga menghargai ketegasanmu (+3 Kepercayaan), namun pemberi dana kecewa.`,
  };
}
