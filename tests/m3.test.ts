import { describe, expect, it } from 'vitest';
import {
  akhiriMingguRun,
  buatRunBaru,
  getBackgroundsContent,
  getBigEventsContent,
  getCasesContent,
  migrateRunData,
  mulaiProyek,
  VERSI_SKEMA_SAAT_INI,
} from '../src/engine';

describe('M3: 120 Kasus, 4 Latar Belakang Awal, & 4 Event Besar', () => {
  it('memvalidasi 120 kasus unik, 4 latar belakang, dan 4 event besar', () => {
    const cases = getCasesContent();
    expect(cases.length).toBeGreaterThanOrEqual(120);
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    expect(getBackgroundsContent().length).toBe(4);
    expect(getBigEventsContent().length).toBe(4);
  });

  it('4 latar belakang awal memberikan modal awal & energiMaks sesuai perk masing-masing', () => {
    const pensiunan = buatRunBaru('latar-1', { latarPemain: 'pensiunan' });
    const pengusaha = buatRunBaru('latar-2', { latarPemain: 'pengusaha' });
    const pekerjaMuda = buatRunBaru('latar-3', { latarPemain: 'pekerja_muda' });
    const ibuRt = buatRunBaru('latar-4', { latarPemain: 'ibu_rt' });

    expect(pengusaha.kas).toBeGreaterThan(pensiunan.kas);
    expect(pekerjaMuda.energiMaks).toBe(6);
    expect(pekerjaMuda.energi).toBe(6);
    expect(ibuRt.kepercayaan).toBe(60);
  });

  it('Event Besar di Bulan 2 Minggu 3 terpicu dan diredam oleh proyek kesiapsiagaan', () => {
    // Run tanpa proyek
    let runPolos = buatRunBaru('event-polos');
    // Run dengan proyek mitigasi banjir selesai
    let runSiap = buatRunBaru('event-polos');
    runSiap = mulaiProyek(runSiap, 'proyek_normalisasi_got').run; // 3 mgg
    runSiap = mulaiProyek(runSiap, 'proyek_sumur_resapan').run; // 2 mgg

    // Jalankan sampai akhir Bulan 2 Minggu 3 (mingguKe === 7)
    for (let w = 1; w <= 7; w++) {
      runPolos = akhiriMingguRun(runPolos).run;
      runSiap = akhiriMingguRun(runSiap).run;
    }

    expect(runPolos.eventBesarSelesai).toContain('event_banjir_besar');
    expect(runSiap.eventBesarSelesai).toContain('event_banjir_besar');
    expect(runSiap.ringkasanTerakhir?.catatan.some((c) => c.includes('berhasil diredam'))).toBe(
      true
    );
  });

  it('migrasi save v2 ke v3 menambahkan pelacakan eventBesarSelesai & jumlahKasusDiabaikan', () => {
    const runV3 = buatRunBaru('tes-migrasi-v3');
    const rawV2: Record<string, unknown> = { ...runV3, versiSkema: 2 };
    delete rawV2.jumlahKasusDiabaikan;
    delete rawV2.eventBesarSelesai;

    const migrated = migrateRunData(rawV2);
    expect(migrated.versiSkema).toBe(VERSI_SKEMA_SAAT_INI);
    expect(migrated.jumlahKasusDiabaikan).toBe(0);
    expect(migrated.eventBesarSelesai).toEqual([]);
  });
});
