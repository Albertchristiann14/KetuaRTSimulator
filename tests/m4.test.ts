import { describe, expect, it } from 'vitest';
import {
  buatRunBaru,
  getTitlesContent,
  hitungPemilihan,
  pilihGelarAkhir,
} from '../src/engine';
import { ambilMomenPalingAbsurd } from '../src/ui/shareCard';

describe('M4: 26 Gelar Akhir & Momen Absurd Share Card', () => {
  it('titles.json memuat minimal 25 gelar unik tervalidasi Zod', () => {
    const titles = getTitlesContent();
    expect(titles.length).toBeGreaterThanOrEqual(25);
    expect(new Set(titles.map((t) => t.id)).size).toBe(titles.length);
  });

  it('memilih gelar spesifik berdasarkan kondisi kemenangan dan kekalahan', () => {
    let run = buatRunBaru('tes-gelar-m4');

    // Menang dengan banyak proyek selesai -> Arsitek Kampung Idaman
    run = {
      ...run,
      proyek: run.proyek.map((p, idx) => (idx < 5 ? { ...p, status: 'selesai' } : p)),
    };
    const gelarArsitek = pilihGelarAkhir(run, 65, true, 'bijak');
    expect(gelarArsitek.id).toBe('rt_arsitek_kampung');

    // Kalah karena terkena audit -> Tersandung Audit RW
    const runAudit = { ...run, terkenaAudit: true };
    const gelarAudit = pilihGelarAkhir(runAudit, 42, false, 'oportunis');
    expect(gelarAudit.id).toBe('rt_tumbang_audit');

    // Menang dengan gaya bijak & kas normal -> Diplomat Warung Kopi
    const runBijak = buatRunBaru('tes-diplomat');
    const gelarBijak = pilihGelarAkhir(runBijak, 58, true, 'bijak');
    expect(gelarBijak.id).toBe('rt_diplomat_kopi');
  });

  it('ambilMomenPalingAbsurd menghasilkan ringkasan naratif yang valid', () => {
    const run = buatRunBaru('tes-momen');
    expect(ambilMomenPalingAbsurd(run).length).toBeGreaterThan(10);

    const runAudit = { ...run, terkenaAudit: true };
    expect(ambilMomenPalingAbsurd(runAudit)).toContain('Audit Mendadak RW');

    const hasil = hitungPemilihan(run);
    expect(hasil.gelarNama.length).toBeGreaterThan(0);
  });
});
