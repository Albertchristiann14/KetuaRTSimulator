import { describe, expect, it } from 'vitest';
import {
  akhiriMingguRun,
  buatRunBaru,
  gelapkanKasRT,
  getCasesContent,
  getProjectsContent,
  hitungBonusProyekSukses,
  hitungPemilihan,
  migrateRunData,
  mulaiProyek,
  VERSI_SKEMA_SAAT_INI,
} from '../src/engine';

describe('M2: Proyek Paralel, Penggelapan Kas + Audit RW, & Bonus Integritas', () => {
  it('konten M2 memuat minimal 70 kasus dan 20 proyek tervalidasi Zod', () => {
    expect(getCasesContent().length).toBeGreaterThanOrEqual(70);
    expect(getProjectsContent().length).toBeGreaterThanOrEqual(20);
  });

  it('dapat memulai beberapa proyek secara paralel dan menyelesaikannya setelah durasiMinggu', () => {
    let run = buatRunBaru('tes-proyek-paralel');
    const res1 = mulaiProyek(run, 'proyek_papan_informasi'); // 1 minggu, 450rb
    run = res1.run;
    const res2 = mulaiProyek(run, 'proyek_wifi_balai'); // 1 minggu, 600rb
    run = res2.run;

    const berjalan = run.proyek.filter((p) => p.status === 'berjalan');
    expect(berjalan.length).toBe(2);

    // Akhiri 1 minggu -> kedua proyek 1-minggu selesai bersamaan!
    run = akhiriMingguRun(run).run;
    const selesai = run.proyek.filter((p) => p.status === 'selesai');
    expect(selesai.length).toBe(2);
    expect(hitungBonusProyekSukses(run)).toBeGreaterThan(0);
  });

  it('penggelapan kas menambah kas cepat dan menjadwalkan audit_rw di antreanKonsekuensi', () => {
    let run = buatRunBaru('tes-korupsi-audit');
    const kasAwal = run.kas;

    const res = gelapkanKasRT(run);
    run = res.run;

    expect(run.kas).toBe(kasAwal + 550_000);
    expect(run.jumlahPenggelapan).toBe(1);
    expect(run.antreanKonsekuensi.some((k) => k.tipe === 'audit_rw')).toBe(true);
  });

  it('pemain bebas suap & korupsi yang membangun proyek mendapat Bonus Integritas di pemilihan', () => {
    let run = buatRunBaru('tes-integritas');
    run = mulaiProyek(run, 'proyek_papan_informasi').run;
    run = mulaiProyek(run, 'proyek_wifi_balai').run;
    run = akhiriMingguRun(run).run;

    const hasilBersih = hitungPemilihan(run);
    expect(hasilBersih.bonusIntegritas).toBeGreaterThan(0);

    // Jika melakukan penggelapan, bonus integritas langsung hilang
    const runKorupsi = gelapkanKasRT(run).run;
    const hasilKorupsi = hitungPemilihan(runKorupsi);
    expect(hasilKorupsi.bonusIntegritas).toBe(0);
    expect(hasilKorupsi.penaltiSkandalLawan).toBeGreaterThan(hasilBersih.penaltiSkandalLawan);
  });

  it('migrasi save v1 (proyek dummy) otomatis naik ke v2 dengan 20 proyek aktif', () => {
    const runV2 = buatRunBaru('tes-migrasi-v1-v2');
    const rawV1: Record<string, unknown> = {
      ...runV2,
      versiSkema: 1,
      proyek: [
        {
          id: 'proyek_dummy',
          kategori: 'keamanan',
          nama: 'Dummy',
          biayaKas: 100000,
          durasiMinggu: 2,
          syarat: 'M2',
          status: 'segera_hadir_m2',
          efekPasif: '-',
          progres: 0,
        },
      ],
    };
    delete rawV1.jumlahPenggelapan;
    delete rawV1.terkenaAudit;

    const migrated = migrateRunData(rawV1);
    expect(migrated.versiSkema).toBe(VERSI_SKEMA_SAAT_INI);
    expect(migrated.proyek.length).toBeGreaterThanOrEqual(20);
    expect(migrated.jumlahPenggelapan).toBe(0);
    expect(migrated.terkenaAudit).toBe(false);
  });
});
