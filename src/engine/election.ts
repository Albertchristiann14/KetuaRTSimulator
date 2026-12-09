import { getTitlesContent, TitleDef } from './contentLoader';
import { GayaKey, HasilPemilihan, Run } from './schemas';
import { clamp } from './tick';

export function tentukanGayaDominan(skorGaya: Run['skorGaya']): GayaKey {
  const entries = Object.entries(skorGaya) as [GayaKey, number][];
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

export function pilihGelarAkhir(
  run: Run,
  suaraPemain: number,
  menang: boolean,
  gayaDominan: GayaKey
): TitleDef {
  const titles = getTitlesContent();
  const findTitle = (id: string) => titles.find((t) => t.id === id) ?? titles[0];

  if (!menang) {
    if (run.terkenaAudit) {
      return findTitle('rt_tumbang_audit');
    }
    if (run.utangPolitik.length >= 3) {
      return findTitle('rt_terlalu_banyak_utang');
    }
    if (run.kas < 0) {
      return findTitle('rt_bangkrut_kas');
    }
    if (suaraPemain < 40 || run.jumlahHoaksDibiarkan >= 3) {
      return findTitle('rt_dikudeta_wa');
    }
    if (suaraPemain >= 45) {
      return findTitle('rt_ditinggal_faksi');
    }
    return findTitle('rt_lengser');
  }

  const musuhTokoh = run.tokohKunci.filter((t) => t.loyalitas < 35).length;
  const pernahSuap = run.utangPolitik.length > 0 || run.jumlahPenggelapan > 0;
  const proyekSelesai = run.proyek.filter((p) => p.status === 'selesai').length;
  const suapDeveloper = run.utangPolitik.some(
    (u) => u.pemberi.toLowerCase().includes('kontraktor') && u.status === 'dipenuhi'
  );
  const avgAman =
    run.blokWarga.reduce((a, b) => a + b.tingkatKeamanan, 0) / (run.blokWarga.length || 1);
  const avgBersih =
    run.blokWarga.reduce((a, b) => a + b.tingkatKebersihan, 0) / (run.blokWarga.length || 1);
  const faksiKos = run.faksi.find((f) => f.id === 'faksi_kos')?.dukungan ?? 0;

  if (run.kepercayaan >= 80 && !pernahSuap) {
    return findTitle('rt_paling_dicintai');
  }
  if (proyekSelesai >= 5) {
    return findTitle('rt_arsitek_kampung');
  }
  if (suapDeveloper) {
    return findTitle('rt_titipan_developer');
  }
  if (run.kas >= 5_000_000 && run.utangPolitik.length >= 1) {
    return findTitle('rt_sultan');
  }
  if (run.jumlahPenggelapan >= 1 && !run.terkenaAudit) {
    return findTitle('rt_licin_tapi_lolos');
  }
  if (gayaDominan === 'tegas' && musuhTokoh >= 2) {
    return findTitle('rt_tangan_besi');
  }
  if (gayaDominan === 'idealis' && !pernahSuap && run.kas < 2_500_000) {
    return findTitle('rt_anti_mainstream');
  }
  if (run.reputasiRW >= 75) {
    return findTitle('rt_kesayangan_rw');
  }
  if (faksiKos >= 68) {
    return findTitle('rt_sahabat_anak_kos');
  }
  if (avgAman >= 72) {
    return findTitle('rt_panglima_ronda');
  }
  if (avgBersih >= 72) {
    return findTitle('rt_pejuang_bersih');
  }
  if (!pernahSuap && run.kas >= 3_000_000) {
    return findTitle('rt_bendahara_ketat');
  }
  if (gayaDominan === 'bijak') {
    return findTitle('rt_diplomat_kopi');
  }
  if (gayaDominan === 'populis') {
    return findTitle('rt_populis_merakyat');
  }
  if (gayaDominan === 'oportunis') {
    return findTitle('rt_oportunis_ulung');
  }
  if (run.latarPemain === 'pensiunan') {
    return findTitle('rt_pensiunan_kharismatik');
  }
  if (run.latarPemain === 'pengusaha') {
    return findTitle('rt_pengusaha_cerdik');
  }
  if (run.latarPemain === 'pekerja_muda') {
    return findTitle('rt_muda_energik');
  }
  if (run.latarPemain === 'ibu_rt') {
    return findTitle('rt_bunda_lingkungan');
  }

  return findTitle('rt_bertahan');
}

/**
 * Formula 10.2 PRD:
 * SuaraPemain = 0,45(KepuasanBlok) + 0,35(RataDukunganFaksi) + 0,20(PengaruhTokohKunci) - PenaltiSkandal/Lawan
 */
export function hitungPemilihan(run: Run): HasilPemilihan {
  const totalKK = run.blokWarga.reduce((acc, b) => acc + b.jumlahKK, 0) || 1;
  const kepuasanBlok =
    run.blokWarga.reduce((acc, b) => acc + b.kepuasan * b.jumlahKK, 0) / totalKK;

  const rataDukunganFaksi =
    run.faksi.reduce((acc, f) => acc + f.dukungan, 0) / (run.faksi.length || 1);

  const pengaruhTokohKunci =
    run.tokohKunci.reduce((acc, t) => acc + t.loyalitas, 0) / (run.tokohKunci.length || 1);

  let penaltiUtang = 0;
  for (const u of run.utangPolitik) {
    penaltiUtang += u.status === 'ditolak' ? 2.0 : 5.0;
  }
  const penaltiKorupsi = run.jumlahPenggelapan * 4 + (run.terkenaAudit ? 10 : 0);

  const lawan = run.tokohKunci.find((t) => t.isLawanPolitik);
  const penaltiLawan = 5.5 + (lawan && lawan.loyalitas < 55 ? (55 - lawan.loyalitas) * 0.25 : 0);
  const penaltiHoaks = run.jumlahHoaksDibiarkan * 2.5;
  const penaltiSkandalLawan = Number(
    (penaltiUtang + penaltiKorupsi + penaltiLawan + penaltiHoaks).toFixed(2)
  );

  // Bonus integritas (keputusan M2): 100% bebas suap & penggelapan + aktif bangun proyek
  const proyekSelesai = run.proyek.filter((p) => p.status === 'selesai').length;
  const bersihTotal = run.utangPolitik.length === 0 && run.jumlahPenggelapan === 0;
  const bonusIntegritas = bersihTotal
    ? Number(Math.min(8, 2 + proyekSelesai * 1.5).toFixed(1))
    : 0;

  const suaraMentah =
    0.45 * kepuasanBlok +
    0.35 * rataDukunganFaksi +
    0.2 * pengaruhTokohKunci +
    bonusIntegritas -
    penaltiSkandalLawan;

  const suaraPemain = Number(clamp(suaraMentah, 0, 100).toFixed(1));
  const menang = suaraPemain >= 50;
  const gayaDominan = tentukanGayaDominan(run.skorGaya);
  const gelar = pilihGelarAkhir(run, suaraPemain, menang, gayaDominan);

  return {
    suaraPemain,
    menang,
    kepuasanBlok: Number(kepuasanBlok.toFixed(1)),
    rataDukunganFaksi: Number(rataDukunganFaksi.toFixed(1)),
    pengaruhTokohKunci: Number(pengaruhTokohKunci.toFixed(1)),
    penaltiSkandalLawan,
    bonusIntegritas,
    gelarId: gelar.id,
    gelarNama: gelar.nama,
    gelarDeskripsi: gelar.deskripsi,
    gayaDominan,
  };
}
