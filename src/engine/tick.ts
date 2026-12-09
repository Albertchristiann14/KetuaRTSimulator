import { getCalendarByMonth } from './contentLoader';
import { createRng, RngStream } from './rng';
import {
  AlasanPerubahan,
  BlokWarga,
  Faksi,
  Kasus,
  KasusAktif,
  KonsekuensiTertunda,
  PesanWA,
  RingkasanMinggu,
  Run,
  TokohKunci,
} from './schemas';

export const BIAYA_OPERASIONAL_BULANAN = {
  hansip: 950_000,
  sampah: 650_000,
  perawatan: 350_000,
} as const;

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export interface TickHooks {
  pilihKasusBerikutnya?: (run: Run, kasusPool: Kasus[], rng: RngStream, eskalasiIds: string[]) => KasusAktif[];
  buatPesanWABaru?: (run: Run, rng: RngStream) => PesanWA[];
  hitungPemilihanAkhir?: (run: Run) => Run['hasilPemilihan'];
}

export function akhiriMinggu(
  state: Run,
  kasusPool: Kasus[] = [],
  hooks: TickHooks = {}
): { run: Run; ringkasan: RingkasanMinggu } {
  if (state.selesai) {
    throw new Error('Run sudah selesai di minggu ke-48.');
  }

  const rng = createRng(state.rngState);
  const perubahan: AlasanPerubahan[] = [];
  const catatan: string[] = [];

  // Salinan dalam agar tidak memutasi state input
  let kas = state.kas;
  let kepercayaan = state.kepercayaan;
  let reputasiRW = state.reputasiRW;
  let jumlahHoaksDibiarkan = state.jumlahHoaksDibiarkan;
  let terkenaAudit = state.terkenaAudit;
  const blokWarga: BlokWarga[] = state.blokWarga.map((b) => ({ ...b }));
  const tokohKunci: TokohKunci[] = state.tokohKunci.map((t) => ({
    ...t,
    traits: [...t.traits],
    memori: [...t.memori],
  }));
  const faksi: Faksi[] = state.faksi.map((f) => ({ ...f }));
  const proyek = state.proyek.map((p) => ({
    ...p,
    efek: p.efek ? { ...p.efek } : undefined,
  }));
  let antreanKonsekuensi: KonsekuensiTertunda[] = state.antreanKonsekuensi.map((k) => ({
    ...k,
    payload: { ...k.payload },
  }));
  const pesanWA: PesanWA[] = state.pesanWA.map((p) => ({ ...p }));
  const utangPolitik = state.utangPolitik.map((u) => ({ ...u }));
  const kasusSelesaiIds = [...state.kasusSelesaiIds];
  const tagihanSuapMenunggu = [...state.tagihanSuapMenunggu];

  const ubahKepercayaan = (delta: number, alasan: string) => {
    if (delta === 0) return;
    kepercayaan = clamp(kepercayaan + delta, 0, 100);
    perubahan.push({ sumberDaya: 'kepercayaan', delta, alasan });
  };

  const ubahKas = (delta: number, alasan: string) => {
    if (delta === 0) return;
    kas += delta;
    perubahan.push({ sumberDaya: 'kas', delta, alasan });
  };

  const ubahReputasiRW = (delta: number, alasan: string) => {
    if (delta === 0) return;
    reputasiRW = clamp(reputasiRW + delta, 0, 100);
    perubahan.push({ sumberDaya: 'reputasiRW', delta, alasan });
  };

  // 1. Proses kasus aktif yang masih menunggu (dianggap diabaikan/ditunda)
  for (const ka of state.kasusAktif) {
    if (ka.status !== 'menunggu') continue;
    const def = kasusPool.find((k) => k.id === ka.kasusId);
    const judul = def?.judul ?? ka.kasusId;
    const blok = blokWarga.find((b) => b.id === ka.blokTargetId);
    const tokoh = tokohKunci.find((t) => t.id === ka.tokohUtamaId);

    ubahKepercayaan(-2, `${judul} (Mgg ${state.mingguKe}) dibiarkan tanpa tindakan`);
    if (blok) {
      blok.kepuasan = clamp(blok.kepuasan - 3, 0, 100);
    }
    if (tokoh) {
      tokoh.loyalitas = clamp(tokoh.loyalitas - 3, 0, 100);
      tokoh.memori.push(`abaikan:${ka.kasusId}:m${state.mingguKe}`);
    }

    if (def?.eskalasiJikaDiabaikan) {
      const targetMinggu = Math.min(48, state.mingguKe + def.eskalasiJikaDiabaikan.tundaMinggu);
      antreanKonsekuensi.push({
        id: `esk_${ka.kasusId}_m${state.mingguKe}`,
        mingguEksekusi: targetMinggu,
        sumberKasusId: ka.kasusId,
        tipe: 'eskalasi_kasus',
        payload: {
          judul: `Eskalasi: ${judul}`,
          deskripsi: def.eskalasiJikaDiabaikan.deskripsiSingkat,
          idKasusLanjutan: def.eskalasiJikaDiabaikan.idKasusLanjutan,
          blokTargetId: ka.blokTargetId,
        },
      });
      catatan.push(`Kasus "${judul}" diabaikan dan berisiko membesar di Minggu ${targetMinggu}.`);
    }
  }

  // 2. Cek hoaks di Grup WA yang dibiarkan >= 2 minggu
  for (const msg of pesanWA) {
    if (msg.hoaksAktif && msg.statusRespon === 'belum' && state.mingguKe - msg.minggu >= 2) {
      msg.statusRespon = 'dibiarkan';
      msg.hoaksAktif = false;
      jumlahHoaksDibiarkan += 1;
      ubahKepercayaan(-3, `Hoaks dari ${msg.namaPengirim} (Mgg ${msg.minggu}) dibiarkan menyebar`);
      for (const f of faksi) {
        f.dukungan = clamp(f.dukungan - 1, 0, 100);
      }
    }
  }

  // 3. Eksekusi antrean konsekuensi tertunda yang jatuh tempo minggu ini
  const eskalasiIdsUntukMingguDepan: string[] = [];
  const sisaAntrean: KonsekuensiTertunda[] = [];

  for (const kons of antreanKonsekuensi) {
    if (kons.mingguEksekusi <= state.mingguKe) {
      if (kons.tipe === 'eskalasi_kasus' && kons.payload.idKasusLanjutan) {
        eskalasiIdsUntukMingguDepan.push(kons.payload.idKasusLanjutan);
        catatan.push(kons.payload.deskripsi);
      } else if (kons.tipe === 'tagihan_suap') {
        catatan.push(`Tagihan utang politik muncul: ${kons.payload.deskripsi}`);
        if (kons.payload.utangPolitikId) {
          tagihanSuapMenunggu.push(kons.payload.utangPolitikId);
        }
        if (kons.payload.deltaKepercayaan) {
          ubahKepercayaan(kons.payload.deltaKepercayaan, kons.payload.judul);
        }
        if (kons.payload.deltaReputasiRW) {
          ubahReputasiRW(kons.payload.deltaReputasiRW, kons.payload.judul);
        }
      } else if (kons.tipe === 'audit_rw') {
        const peluangTerungkap = clamp(0.35 + state.jumlahPenggelapan * 0.15, 0.35, 0.9);
        if (rng.chance(peluangTerungkap)) {
          terkenaAudit = true;
          ubahKepercayaan(-10, 'Skandal Audit RW: ditemukan selisih nota kas RT!');
          ubahReputasiRW(-14, 'RW melayangkan peringatan keras soal laporan kas');
          ubahKas(-300_000, 'Pengembalian selisih & sanksi administrasi Audit RW');
          catatan.push('SKANDAL AUDIT RW! Warga heboh setelah nota ganda terbongkar.');
        } else {
          catatan.push('Audit rutin RW selesai tanpa temuan kuat, namun RW mulai memantau.');
        }
      } else if (kons.tipe === 'efek_proyek') {
        if (kons.payload.deltaKas) ubahKas(kons.payload.deltaKas, kons.payload.judul);
        if (kons.payload.deltaKepercayaan) {
          ubahKepercayaan(kons.payload.deltaKepercayaan, kons.payload.judul);
        }
      }
    } else {
      sisaAntrean.push(kons);
    }
  }
  antreanKonsekuensi = sisaAntrean;

  // 3b. Progres semua proyek yang sedang berjalan secara paralel (M2)
  for (const p of proyek) {
    if (p.status !== 'berjalan') continue;
    p.progres += 1;
    if (p.progres >= p.durasiMinggu) {
      p.status = 'selesai';
      catatan.push(`🎉 Proyek "${p.nama}" resmi selesai dibangun!`);
      if (p.efek) {
        if (p.efek.kepercayaan) ubahKepercayaan(p.efek.kepercayaan, `Proyek "${p.nama}" selesai`);
        if (p.efek.reputasiRW) ubahReputasiRW(p.efek.reputasiRW, `Proyek "${p.nama}" diapresiasi RW`);
        for (const b of blokWarga) {
          if (p.efek.kepuasanBlok) b.kepuasan = clamp(b.kepuasan + p.efek.kepuasanBlok, 0, 100);
          if (p.efek.keamananBlok) b.tingkatKeamanan = clamp(b.tingkatKeamanan + p.efek.keamananBlok, 0, 100);
          if (p.efek.kebersihanBlok) b.tingkatKebersihan = clamp(b.tingkatKebersihan + p.efek.kebersihanBlok, 0, 100);
        }
      }
    }
  }

  // Cek efek pasif proyek selesai untuk mitigasi risiko musiman
  const adaMitigasiHujan = proyek.some((p) => p.status === 'selesai' && p.efek?.kurangiRisikoHujan);
  const adaMitigasiMaling = proyek.some((p) => p.status === 'selesai' && p.efek?.kurangiRisikoMaling);

  // 4. Efek musiman ringan (PRD 7.1)
  const infoBulan = getCalendarByMonth(state.bulan);
  if (infoBulan.musim === 'hujan' && rng.chance(adaMitigasiHujan ? 0.1 : 0.25)) {
    for (const b of blokWarga) {
      b.tingkatKebersihan = clamp(b.tingkatKebersihan - 2, 0, 100);
    }
    ubahKepercayaan(-1, `Hujan deras (${infoBulan.namaBulan}) membuat genangan di beberapa gang`);
  }
  if (infoBulan.tagMusim.includes('rawan_maling') && rng.chance(adaMitigasiMaling ? 0.1 : 0.25)) {
    for (const b of blokWarga) {
      b.tingkatKeamanan = clamp(b.tingkatKeamanan - 2, 0, 100);
    }
    catatan.push('Musim mudik Lebaran meningkatkan kerawanan rumah kosong.');
  }

  // 4b. Tekanan lingkungan mingguan: jika keamanan/kebersihan sangat rendah, kepuasan turun tipis
  for (const b of blokWarga) {
    if (b.tingkatKeamanan < 45 || b.tingkatKebersihan < 45) {
      b.kepuasan = clamp(b.kepuasan - 1, 0, 100);
    }
  }

  // 5. Loop Bulanan setiap Minggu ke-4 (PRD 6.4)
  let agendaBulanan: string | null = null;
  if (state.minggu === 4) {
    let totalIuran = 0;
    let totalTunggakanKK = 0;

    for (const b of blokWarga) {
      const iuranPerKK = 32_000 + Math.round(b.rataEkonomi * 250);
      // Faktor kepatuhan dipengaruhi kepatuhan blok dan kepercayaan RT
      const faktorKepercayaan = kepercayaan < 40 ? 0.72 : kepercayaan < 60 ? 0.88 : 0.96;
      const rasioBayar = clamp((b.kepatuhanIuran / 100) * faktorKepercayaan, 0.35, 0.98);
      const kkBayar = Math.round(b.jumlahKK * rasioBayar);
      totalTunggakanKK += Math.max(0, b.jumlahKK - kkBayar);
      totalIuran += kkBayar * iuranPerKK;
    }

    ubahKas(
      totalIuran,
      `Iuran bulanan ${infoBulan.namaBulan} (${totalTunggakanKK} KK menunggak)`
    );

    // Tambahan pemasukan pasif proyek (mis. Bank Sampah)
    for (const p of proyek) {
      if (p.status === 'selesai' && p.efek?.kasBulanan) {
        ubahKas(p.efek.kasBulanan, `Hasil bulanan proyek "${p.nama}"`);
      }
    }

    const totalBiayaRutin =
      BIAYA_OPERASIONAL_BULANAN.hansip +
      BIAYA_OPERASIONAL_BULANAN.sampah +
      BIAYA_OPERASIONAL_BULANAN.perawatan;
    ubahKas(
      -totalBiayaRutin,
      'Biaya rutin bulanan (gaji hansip, petugas sampah, perawatan pos)'
    );

    agendaBulanan = infoBulan.agendaRutin;
    if (kas >= 0) {
      ubahKepercayaan(2, `Agenda bulanan "${agendaBulanan}" berjalan lancar`);
      ubahReputasiRW(1, `Laporan bulanan ${infoBulan.namaBulan} rapi ke RW`);
    } else {
      ubahKepercayaan(-3, `Kas defisit saat agenda "${agendaBulanan}", warga mulai kasak-kusuk`);
      ubahReputasiRW(-2, `RW menegur karena kas RT defisit di Bulan ${state.bulan}`);
    }
  }

  const ringkasan: RingkasanMinggu = {
    mingguKe: state.mingguKe,
    bulan: state.bulan,
    minggu: state.minggu,
    perubahan,
    catatan,
    agendaBulanan,
  };

  // 6. Cek apakah periode 48 minggu selesai
  const selesai = state.mingguKe >= 48;
  const mingguKeBaru = selesai ? 48 : state.mingguKe + 1;
  const bulanBaru = Math.floor((mingguKeBaru - 1) / 4) + 1;
  const mingguBaru = ((mingguKeBaru - 1) % 4) + 1;

  const nextState: Run = {
    ...state,
    rngState: rng.getState(),
    bulan: bulanBaru,
    minggu: mingguBaru,
    mingguKe: mingguKeBaru,
    kas,
    kepercayaan,
    energi: state.energiMaks,
    reputasiRW,
    blokWarga,
    tokohKunci,
    faksi,
    utangPolitik,
    antreanKonsekuensi,
    kasusSelesaiIds,
    pesanWA,
    aksiWATersisa: 2,
    proyek,
    tagihanSuapMenunggu,
    jumlahHoaksDibiarkan,
    terkenaAudit,
    ringkasanTerakhir: ringkasan,
    selesai,
  };

  if (selesai) {
    nextState.kasusAktif = [];
    if (hooks.hitungPemilihanAkhir) {
      nextState.hasilPemilihan = hooks.hitungPemilihanAkhir(nextState);
    }
    return { run: nextState, ringkasan };
  }

  // Pilih kasus & pesan WA untuk minggu baru
  if (hooks.pilihKasusBerikutnya && kasusPool.length > 0) {
    nextState.kasusAktif = hooks.pilihKasusBerikutnya(
      nextState,
      kasusPool,
      rng,
      eskalasiIdsUntukMingguDepan
    );
  } else {
    nextState.kasusAktif = [];
  }

  if (hooks.buatPesanWABaru) {
    const baru = hooks.buatPesanWABaru(nextState, rng);
    nextState.pesanWA = [...nextState.pesanWA, ...baru].slice(-40);
  }

  nextState.rngState = rng.getState();

  return { run: nextState, ringkasan };
}
