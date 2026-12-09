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
    if (suaraPemain < 40 || run.jumlahHoaksDibiarkan >= 3) {
      return findTitle('rt_dikudeta_wa');
    }
    return findTitle('rt_lengser');
  }

  const musuhTokoh = run.tokohKunci.filter((t) => t.loyalitas < 35).length;
  const pernahSuap = run.utangPolitik.length > 0 || run.jumlahPenggelapan > 0;
  const suapDeveloper = run.utangPolitik.some(
    (u) => u.pemberi.toLowerCase().includes('kontraktor') && u.status === 'dipenuhi'
  );

  if (run.kepercayaan >= 80 && !pernahSuap) {
    return findTitle('rt_paling_dicintai');
  }
  if (suapDeveloper) {
    return findTitle('rt_titipan_developer');
  }
  if (run.kas >= 5_000_000 && run.utangPolitik.length >= 1) {
    return findTitle('rt_sultan');
  }
  if (gayaDominan === 'tegas' && musuhTokoh >= 2) {
    return findTitle('rt_tangan_besi');
  }
  if (gayaDominan === 'idealis' && !pernahSuap && run.kas < 2_500_000) {
    return findTitle('rt_anti_mainstream');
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
  const penaltiLawan = 7.5 + (lawan && lawan.loyalitas < 55 ? (55 - lawan.loyalitas) * 0.25 : 0);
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
