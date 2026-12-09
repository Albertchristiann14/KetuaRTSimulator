import { describe, expect, it } from 'vitest';
import {
  akhiriMingguRun,
  buatRunBaru,
  hitungPemilihan,
  kirimPengumumanWA,
  responPesanWA,
  selesaikanKasusRun,
  selesaikanTagihanSuap,
} from '../src/engine';

describe('Politik, Faksi, Grup WA, & Pemilihan Minggu ke-48', () => {
  it('klarifikasi hoaks di Grup WA memulihkan kepercayaan dan mengurangi aksiWATersisa', () => {
    const run = buatRunBaru('tes-wa-1');
    const hoaks = run.pesanWA.find((p) => p.hoaksAktif)!;
    expect(hoaks).toBeDefined();

    const res = responPesanWA(run, hoaks.id, 'klarifikasi');
    expect(res.run.energi).toBe(run.energi - 1);
    expect(res.run.aksiWATersisa).toBe(run.aksiWATersisa - 1);
    expect(res.run.kepercayaan).toBeGreaterThan(run.kepercayaan);
    const updated = res.run.pesanWA.find((p) => p.id === hoaks.id)!;
    expect(updated.hoaksAktif).toBe(false);
    expect(updated.statusRespon).toBe('diklarifikasi');
  });

  it('kirimPengumumanWA meningkatkan kepercayaan dan dukungan faksi', () => {
    const run = buatRunBaru('tes-wa-2');
    const res = kirimPengumumanWA(run, 'Besok kerja bakti jam 7 pagi ya warga!');
    expect(res.run.kepercayaan).toBe(run.kepercayaan + 2);
    expect(res.run.aksiWATersisa).toBe(1);
  });

  it('penagihan utang politik dapat dipenuhi atau ditolak dengan konsekuensi berbeda', () => {
    let run = buatRunBaru('tes-utang');
    run = {
      ...run,
      kasusAktif: [
        {
          kasusId: 'sos_parkir_kos_liar',
          blokTargetId: run.blokWarga[0].id,
          tokohUtamaId: run.tokohKunci[0].id,
          status: 'menunggu',
          opsiDipilihId: null,
          sukses: null,
        },
      ],
    };

    run = selesaikanKasusRun(run, 'sos_parkir_kos_liar', 'suap_juragan_kos').run;
    const utangId = run.utangPolitik[0].id;

    const tolak = selesaikanTagihanSuap(run, utangId, false);
    expect(tolak.run.utangPolitik[0].status).toBe('ditolak');
    expect(tolak.run.kepercayaan).toBeGreaterThan(run.kepercayaan);

    const penuhi = selesaikanTagihanSuap(run, utangId, true);
    expect(penuhi.run.utangPolitik[0].status).toBe('dipenuhi');
    expect(penuhi.run.kepercayaan).toBeLessThan(run.kepercayaan);
  });

  it('perhitungan suara pemilihan sesuai formula 10.2 dan memberikan gelar Lampiran B', () => {
    let run = buatRunBaru('tes-pemilihan-1');
    // Set kondisi ideal untuk RT Paling Dicintai
    run = {
      ...run,
      kepercayaan: 85,
      blokWarga: run.blokWarga.map((b) => ({ ...b, kepuasan: 82 })),
      faksi: run.faksi.map((f) => ({ ...f, dukungan: 80 })),
      tokohKunci: run.tokohKunci.map((t) => ({ ...t, loyalitas: 75 })),
    };

    const hasil = hitungPemilihan(run);
    expect(hasil.menang).toBe(true);
    expect(hasil.suaraPemain).toBeGreaterThanOrEqual(70);
    expect(hasil.gelarId).toBe('rt_paling_dicintai');
  });

  it('menjalankan run penuh 48 minggu sampai pemilihan menghasilkan hasilPemilihan valid', () => {
    let run = buatRunBaru('tes-full-48');
    for (let w = 1; w <= 48; w++) {
      run = akhiriMingguRun(run).run;
    }
    expect(run.selesai).toBe(true);
    expect(run.hasilPemilihan).not.toBeNull();
    expect(run.hasilPemilihan!.gelarNama.length).toBeGreaterThan(0);
  });
});
