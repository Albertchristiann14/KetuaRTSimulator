import { getArchetypesContent, getBackgroundsContent, getProjectsContent } from './contentLoader';
import { createRng } from './rng';
import {
  BlokWarga,
  Faksi,
  Kasus,
  KasusAktif,
  PesanWA,
  Relasi,
  Run,
  TipeRelasi,
  TokohKunci,
  TraitTokoh,
  VERSI_SKEMA_SAAT_INI,
} from './schemas';

const ALL_TRAITS: readonly TraitTokoh[] = ['sabar', 'pemarah', 'pelit', 'kepo', 'cari_muka'];
const TIPE_RELASI: readonly TipeRelasi[] = ['akrab', 'rival', 'kerabat', 'utang'];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export interface InitRunOptions {
  tipeRT?: string;
  latarPemain?: string;
  kasusPool?: Kasus[];
}

export function initRun(seed: string, options: InitRunOptions = {}): Run {
  const rng = createRng(seed);
  const content = getArchetypesContent();

  const blokWarga: BlokWarga[] = content.blokTemplate.map((b) => ({
    ...b,
    rataEkonomi: clamp(b.rataEkonomi + rng.int(-4, 4), 20, 95),
    kepatuhanIuran: clamp(b.kepatuhanIuran + rng.int(-4, 4), 25, 95),
    tingkatKeamanan: clamp(b.tingkatKeamanan + rng.int(-3, 3), 20, 95),
    tingkatKebersihan: clamp(b.tingkatKebersihan + rng.int(-3, 3), 20, 95),
    kepuasan: clamp(b.kepuasan + rng.int(-3, 3), 25, 85),
  }));

  const latarId = options.latarPemain ?? 'pensiunan';
  const latarDef = getBackgroundsContent().find((b) => b.id === latarId);

  const faksi: Faksi[] = content.faksiTemplate.map((f) => {
    const bonusLatar = latarDef?.faksiBonus[f.id] ?? 0;
    return {
      ...f,
      dukungan: clamp(f.dukungan + rng.int(-3, 3) + bonusLatar, 20, 85),
    };
  });

  // Tentukan kandidat lawan politik (biasanya Warga Kritis, Kontraktor, atau Juragan Kos)
  const kandidatLawan = ['Warga Kritis', 'Kontraktor', 'Juragan Kos'];
  const arketipeLawan = rng.pick(kandidatLawan);

  const tokohKunci: TokohKunci[] = content.arketipeTokoh.map((item, idx) => {
    const nama = rng.pick(item.poolNama);
    const traitCount = rng.int(1, 2);
    const shuffledTraits = rng.shuffle(ALL_TRAITS);
    const traits = shuffledTraits.slice(0, traitCount);
    const blok = blokWarga[idx % blokWarga.length];
    const isLawanPolitik = item.arketipe === arketipeLawan;

    return {
      id: `tokoh_${idx + 1}`,
      nama,
      arketipe: item.arketipe,
      blokId: blok.id,
      faksiId: item.faksiId,
      traits,
      loyalitas: isLawanPolitik ? rng.int(24, 36) : rng.int(42, 62),
      mood: isLawanPolitik ? rng.int(35, 45) : rng.int(48, 65),
      peranSosial: item.peranSosial,
      memori: [],
      isLawanPolitik,
      avatar: item.avatar,
    };
  });

  // Buat graf relasi sederhana antar tokoh (7 pasang relasi unik)
  const relasi: Relasi[] = [];
  const pairsUsed = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const a = rng.int(0, tokohKunci.length - 1);
    let b = rng.int(0, tokohKunci.length - 1);
    if (a === b) b = (a + 1) % tokohKunci.length;
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (pairsUsed.has(key)) continue;
    pairsUsed.add(key);

    relasi.push({
      tokohA: tokohKunci[a].id,
      tokohB: tokohKunci[b].id,
      tipe: rng.pick(TIPE_RELASI),
      kekuatan: rng.int(35, 85),
    });
  }

  const siGosip = tokohKunci.find((t) => t.arketipe === 'Si Gosip') ?? tokohKunci[0];
  const sesepuh = tokohKunci.find((t) => t.arketipe === 'Sesepuh') ?? tokohKunci[1];

  const pesanAwal: PesanWA[] = [
    {
      id: 'wa_m1_1',
      minggu: 1,
      pengirimId: sesepuh.id,
      namaPengirim: sesepuh.nama,
      tipe: 'pengumuman',
      teks: `Selamat bertugas Pak RT baru! Warga berharap lingkungan kita makin guyub. Cek tab Laporan buat lihat keluhan pertama minggu ini ya.`,
      statusRespon: 'info',
      hoaksAktif: false,
    },
    {
      id: 'wa_m1_2',
      minggu: 1,
      pengirimId: siGosip.id,
      namaPengirim: siGosip.nama,
      tipe: 'gosip',
      teks: `Eh beneran iuran RT bulan ini mau naik? Katanya di grup sebelah udah rame tuh 👀`,
      statusRespon: 'belum',
      hoaksAktif: true,
    },
  ];

  // Pilih 1 kasus ringan untuk Minggu 1 (tutorial interaktif)
  const kasusAktif: KasusAktif[] = [];
  if (options.kasusPool && options.kasusPool.length > 0) {
    const ringan =
      options.kasusPool.find((k) => k.syaratKondisi.mingguPertamaSaja) ??
      options.kasusPool.find((k) => k.keparahan <= 2 && !k.syaratKondisi.hanyaEskalasi) ??
      options.kasusPool[0];
    if (ringan) {
      kasusAktif.push({
        kasusId: ringan.id,
        blokTargetId: blokWarga[0].id,
        tokohUtamaId: tokohKunci[0].id,
        status: 'menunggu',
        opsiDipilihId: null,
        sukses: null,
      });
    }
  }

  const energiMaks = 5 + (latarDef?.bonusEnergiMaks ?? 0);

  return {
    seed,
    rngState: rng.getState(),
    versiSkema: VERSI_SKEMA_SAAT_INI,
    tipeRT: options.tipeRT ?? 'standar',
    latarPemain: latarId,
    bulan: 1,
    minggu: 1,
    mingguKe: 1,
    kas: 2_500_000 + (latarDef?.bonusKas ?? 0),
    kepercayaan: clamp(52 + (latarDef?.bonusKepercayaan ?? 0), 0, 100),
    energi: energiMaks,
    energiMaks,
    reputasiRW: 50,
    skorGaya: {
      bijak: 0,
      populis: 0,
      tegas: 0,
      oportunis: 0,
      idealis: 0,
    },
    utangPolitik: [],
    antreanKonsekuensi: [],
    riwayatKeputusan: [],
    // Field cadangan PRD 10.1
    jabatan: 'RT',
    wilayahId: 'rt-01',
    riwayatJabatan: [],
    danaBantuan: {
      saldo: 0,
      jumlahPembelian: 0,
      mingguPembelianTerakhir: null,
    },
    bertandaBantuanDana: false,
    // Koleksi simulasi aktif
    blokWarga,
    tokohKunci,
    relasi,
    faksi,
    kasusAktif,
    kasusSelesaiIds: [],
    pesanWA: pesanAwal,
    aksiWATersisa: 2,
    proyek: getProjectsContent().map((p) => ({
      ...p,
      efek: p.efek ? { ...p.efek } : undefined,
    })),
    tagihanSuapMenunggu: [],
    jumlahHoaksDibiarkan: 0,
    jumlahPenggelapan: 0,
    terkenaAudit: false,
    jumlahKasusDiabaikan: 0,
    eventBesarSelesai: [],
    ringkasanTerakhir: null,
    hasilPemilihan: null,
    selesai: false,
  };
}
