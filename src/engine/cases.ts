import { getBackgroundsContent, getCalendarByMonth } from './contentLoader';
import { hitungBonusProyekSukses } from './projects';
import { createRng, RngStream } from './rng';
import {
  AlasanPerubahan,
  DampakOpsi,
  Kasus,
  KasusAktif,
  KonsekuensiTertunda,
  OpsiKasus,
  Run,
  TokohKunci,
  UtangPolitik,
} from './schemas';
import { clamp } from './tick';

export interface HasilPenyelesaianKasus {
  sukses: boolean;
  peluangSukses: number;
  perubahan: AlasanPerubahan[];
  pesan: string;
}

/**
 * Formula 10.2 PRD:
 * Psukses = DasarOpsi + (BonusLatar * w1) + (RelasiTokoh * w2) + BonusProyek - (Keparahan * w3) +/- AcakTerkontrol
 */
export function hitungPeluangSukses(
  kasus: Kasus,
  opsi: OpsiKasus,
  tokoh: TokohKunci | undefined,
  rng: RngStream,
  bonusProyek = 0,
  bonusLatar = 0
): number {
  if (opsi.dasarPeluangSukses >= 1) return 1;

  const w2 = 0.002; // pengaruh loyalitas tokoh (0..100 -> -0.10 .. +0.10 relatif netral 50)
  const w3 = 0.02; // penalti keparahan (1..5)
  const relasiTokoh = tokoh ? tokoh.loyalitas - 50 : 0;
  const acakTerkontrol = (rng.next() - 0.5) * 0.06; // +/- 3%

  const raw =
    opsi.dasarPeluangSukses +
    bonusLatar +
    relasiTokoh * w2 +
    bonusProyek -
    (kasus.keparahan - 1) * w3 +
    acakTerkontrol;

  return clamp(Number(raw.toFixed(3)), 0.1, 0.99);
}

/**
 * Formula 10.2 PRD:
 * ΔLoyalitas = DampakKeputusan + ModifierTrait + EfekRelasiSekutu - PenaltiPengabaian
 */
export function hitungDeltaLoyalitas(baseDelta: number, tokoh: TokohKunci | undefined): number {
  if (!tokoh || baseDelta === 0) return baseDelta;
  let modifier = 0;
  if (tokoh.traits.includes('pemarah') && baseDelta < 0) modifier -= 2;
  if (tokoh.traits.includes('sabar') && baseDelta < 0) modifier += 1;
  if (tokoh.traits.includes('cari_muka') && baseDelta > 0) modifier += 2;
  return baseDelta + modifier;
}

export function kasusMemenuhiSyarat(kasus: Kasus, run: Run): boolean {
  const s = kasus.syaratKondisi;
  if (s.hanyaEskalasi) return false;
  if (s.mingguPertamaSaja && run.mingguKe !== 1) return false;

  const infoBulan = getCalendarByMonth(run.bulan);
  if (s.musim && infoBulan.musim !== s.musim) return false;
  if (s.bulanMin !== undefined && run.bulan < s.bulanMin) return false;
  if (s.bulanMax !== undefined && run.bulan > s.bulanMax) return false;
  if (s.kasMaks !== undefined && run.kas > s.kasMaks) return false;
  if (s.kepercayaanMaks !== undefined && run.kepercayaan > s.kepercayaanMaks) return false;

  if (s.wajibTagMemori) {
    const adaTag = run.tokohKunci.some((t) => t.memori.includes(s.wajibTagMemori!));
    if (!adaTag) return false;
  }
  return true;
}

export function pilihKasusMingguan(
  run: Run,
  kasusPool: Kasus[],
  rng: RngStream,
  eskalasiIds: string[] = []
): KasusAktif[] {
  const hasil: KasusAktif[] = [];
  const dipakai = new Set<string>();

  const buatKasusAktif = (def: Kasus): KasusAktif => {
    const kandidatTokoh = run.tokohKunci.filter((t) => def.tokohTerlibat.includes(t.arketipe));
    const tokohUtama =
      kandidatTokoh.length > 0 ? rng.pick(kandidatTokoh) : rng.pick(run.tokohKunci);
    const blokTarget =
      run.blokWarga.find((b) => b.id === tokohUtama.blokId) ?? rng.pick(run.blokWarga);
    return {
      kasusId: def.id,
      blokTargetId: blokTarget.id,
      tokohUtamaId: tokohUtama.id,
      status: 'menunggu',
      opsiDipilihId: null,
      sukses: null,
    };
  };

  // 1. Masukkan kasus eskalasi terlebih dahulu
  for (const id of eskalasiIds) {
    const def = kasusPool.find((k) => k.id === id);
    if (def && !dipakai.has(def.id)) {
      dipakai.add(def.id);
      hasil.push(buatKasusAktif(def));
    }
  }

  // 2. Lengkapi hingga target 2-3 kasus per minggu
  const targetJumlah = rng.int(2, 3);
  const kandidatBelumSelesai = kasusPool.filter(
    (k) =>
      !dipakai.has(k.id) &&
      !run.kasusSelesaiIds.includes(k.id) &&
      kasusMemenuhiSyarat(k, run)
  );
  const kandidatCadangan = kasusPool.filter(
    (k) => !dipakai.has(k.id) && kasusMemenuhiSyarat(k, run)
  );

  const poolAcak =
    kandidatBelumSelesai.length >= targetJumlah
      ? rng.shuffle(kandidatBelumSelesai)
      : rng.shuffle(kandidatCadangan);

  for (const def of poolAcak) {
    if (hasil.length >= targetJumlah) break;
    dipakai.add(def.id);
    hasil.push(buatKasusAktif(def));
  }

  return hasil;
}

export function selesaikanOpsiKasus(
  state: Run,
  kasusId: string,
  opsiId: string,
  kasusPool: Kasus[]
): { run: Run; hasil: HasilPenyelesaianKasus } {
  const kaIndex = state.kasusAktif.findIndex(
    (k) => k.kasusId === kasusId && k.status === 'menunggu'
  );
  if (kaIndex === -1) {
    throw new Error(`Kasus aktif "${kasusId}" tidak ditemukan atau sudah selesai.`);
  }

  const def = kasusPool.find((k) => k.id === kasusId);
  if (!def) {
    throw new Error(`Definisi kasus "${kasusId}" tidak ditemukan.`);
  }

  const opsi = def.opsi.find((o) => o.id === opsiId);
  if (!opsi) {
    throw new Error(`Opsi "${opsiId}" tidak ditemukan pada kasus "${kasusId}".`);
  }

  if (state.energi < opsi.biayaEnergi) {
    throw new Error(`Energi tidak cukup (butuh ${opsi.biayaEnergi}, tersisa ${state.energi}).`);
  }
  if (opsi.biayaKas > 0 && state.kas < opsi.biayaKas) {
    throw new Error(`Kas RT tidak cukup untuk opsi ini (butuh Rp${opsi.biayaKas.toLocaleString('id-ID')}).`);
  }

  const rng = createRng(state.rngState);
  const ka = state.kasusAktif[kaIndex];

  const blokWarga = state.blokWarga.map((b) => ({ ...b }));
  const tokohKunci = state.tokohKunci.map((t) => ({
    ...t,
    traits: [...t.traits],
    memori: [...t.memori],
  }));
  const faksi = state.faksi.map((f) => ({ ...f }));
  const antreanKonsekuensi: KonsekuensiTertunda[] = state.antreanKonsekuensi.map((c) => ({
    ...c,
    payload: { ...c.payload },
  }));
  const utangPolitik: UtangPolitik[] = state.utangPolitik.map((u) => ({ ...u }));
  const skorGaya = { ...state.skorGaya };

  const tokohUtama = tokohKunci.find((t) => t.id === ka.tokohUtamaId);
  const blokTarget = blokWarga.find((b) => b.id === ka.blokTargetId);

  const bonusProyek = hitungBonusProyekSukses(state);
  const latarDef = getBackgroundsContent().find((b) => b.id === state.latarPemain);
  const bonusLatar =
    latarDef && latarDef.kategoriBonus.includes(def.kategori) ? latarDef.bonusSuksesKategori : 0;
  const peluangSukses = hitungPeluangSukses(def, opsi, tokohUtama, rng, bonusProyek, bonusLatar);
  const sukses = rng.chance(peluangSukses);
  const dampak: DampakOpsi = sukses || !opsi.dampakGagal ? opsi.dampakSukses : opsi.dampakGagal;

  const perubahan: AlasanPerubahan[] = [];
  let kas = state.kas + dampak.kas;
  let kepercayaan = clamp(state.kepercayaan + dampak.kepercayaan, 0, 100);
  let reputasiRW = clamp(state.reputasiRW + dampak.reputasiRW, 0, 100);
  const energi = state.energi - opsi.biayaEnergi;

  if (opsi.biayaEnergi > 0) {
    perubahan.push({
      sumberDaya: 'energi',
      delta: -opsi.biayaEnergi,
      alasan: `Menangani "${def.judul}"`,
    });
  }
  if (dampak.kas !== 0) {
    perubahan.push({
      sumberDaya: 'kas',
      delta: dampak.kas,
      alasan: `${opsi.label} (${def.judul})`,
    });
  }
  if (dampak.kepercayaan !== 0) {
    perubahan.push({
      sumberDaya: 'kepercayaan',
      delta: dampak.kepercayaan,
      alasan: `${sukses ? 'Berhasil' : 'Kurang mulus'}: ${opsi.label}`,
    });
  }
  if (dampak.reputasiRW !== 0) {
    perubahan.push({
      sumberDaya: 'reputasiRW',
      delta: dampak.reputasiRW,
      alasan: `${def.judul} (${opsi.label})`,
    });
  }

  if (blokTarget) {
    blokTarget.kepuasan = clamp(blokTarget.kepuasan + dampak.kepuasanBlok, 0, 100);
    blokTarget.tingkatKeamanan = clamp(blokTarget.tingkatKeamanan + dampak.keamananBlok, 0, 100);
    blokTarget.tingkatKebersihan = clamp(blokTarget.tingkatKebersihan + dampak.kebersihanBlok, 0, 100);
  }

  if (tokohUtama) {
    const deltaLoy = hitungDeltaLoyalitas(dampak.loyalitasTokoh, tokohUtama);
    tokohUtama.loyalitas = clamp(tokohUtama.loyalitas + deltaLoy, 0, 100);
    tokohUtama.mood = clamp(tokohUtama.mood + (sukses ? 4 : -5), 0, 100);
    if (dampak.tagMemori) {
      tokohUtama.memori.push(dampak.tagMemori);
    }
  }

  for (const [faksiId, delta] of Object.entries(dampak.faksiDelta)) {
    const f = faksi.find((item) => item.id === faksiId);
    if (f && delta !== 0) {
      f.dukungan = clamp(f.dukungan + delta, 0, 100);
    }
  }

  if (dampak.gaya) {
    skorGaya[dampak.gaya] += dampak.gayaPoin;
  }

  // Jika opsi adalah tunda dan kasus punya rantai eskalasi
  if (opsi.adalahTunda && def.eskalasiJikaDiabaikan) {
    const targetMinggu = Math.min(48, state.mingguKe + def.eskalasiJikaDiabaikan.tundaMinggu);
    antreanKonsekuensi.push({
      id: `esk_${def.id}_m${state.mingguKe}`,
      mingguEksekusi: targetMinggu,
      sumberKasusId: def.id,
      tipe: 'eskalasi_kasus',
      payload: {
        judul: `Eskalasi: ${def.judul}`,
        deskripsi: def.eskalasiJikaDiabaikan.deskripsiSingkat,
        idKasusLanjutan: def.eskalasiJikaDiabaikan.idKasusLanjutan,
        blokTargetId: ka.blokTargetId,
      },
    });
  }

  // Jika opsi adalah suap -> catat UtangPolitik & jadwalkan tagihan di antreanKonsekuensi
  if (opsi.adalahSuap && opsi.labelSuap) {
    const utangId = `utang_${def.id}_m${state.mingguKe}`;
    const jatuhTempo = Math.min(47, state.mingguKe + opsi.labelSuap.tundaMinggu);
    utangPolitik.push({
      id: utangId,
      pemberi: opsi.labelSuap.pemberi,
      nominalKas: opsi.labelSuap.nominalKas,
      mingguDiterima: state.mingguKe,
      mingguJatuhTempo: jatuhTempo,
      tuntutan: opsi.labelSuap.tuntutan,
      status: 'aktif',
    });

    antreanKonsekuensi.push({
      id: `tagih_${utangId}`,
      mingguEksekusi: jatuhTempo,
      sumberKasusId: def.id,
      tipe: 'tagihan_suap',
      payload: {
        judul: `Tagihan Utang Politik: ${opsi.labelSuap.pemberi}`,
        deskripsi: `${opsi.labelSuap.pemberi} menagih janji: "${opsi.labelSuap.tuntutan}"`,
        utangPolitikId: utangId,
      },
    });
  }

  const kasusAktifBaru = state.kasusAktif.map((item, idx) =>
    idx === kaIndex
      ? {
          ...item,
          status: opsi.adalahTunda ? ('ditunda' as const) : ('selesai' as const),
          opsiDipilihId: opsi.id,
          sukses,
        }
      : item
  );

  const kasusSelesaiIds = state.kasusSelesaiIds.includes(def.id)
    ? state.kasusSelesaiIds
    : [...state.kasusSelesaiIds, def.id];

  const riwayatKeputusan = [
    ...state.riwayatKeputusan,
    {
      minggu: state.mingguKe,
      kasusId: def.id,
      judulKasus: def.judul,
      opsiId: opsi.id,
      labelOpsi: opsi.label,
      sukses,
    },
  ];

  const nextRun: Run = {
    ...state,
    rngState: rng.getState(),
    kas,
    kepercayaan,
    reputasiRW,
    energi,
    skorGaya,
    blokWarga,
    tokohKunci,
    faksi,
    utangPolitik,
    antreanKonsekuensi,
    kasusAktif: kasusAktifBaru,
    kasusSelesaiIds,
    riwayatKeputusan,
  };

  const pesan = opsi.adalahTunda
    ? `"${def.judul}" ditunda.`
    : sukses
      ? `Berhasil menjalankan "${opsi.label}".`
      : `Upaya "${opsi.label}" kurang berjalan mulus.`;

  return {
    run: nextRun,
    hasil: {
      sukses,
      peluangSukses,
      perubahan,
      pesan,
    },
  };
}
