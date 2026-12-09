import { describe, expect, it } from 'vitest';
import { initRun } from '../src/engine/initRun';
import { akhiriMinggu, BIAYA_OPERASIONAL_BULANAN } from '../src/engine/tick';

describe('Engine Inti: initRun, Tick Mingguan/Bulanan, & Determinisme', () => {
  it('initRun membuat 4 blok warga, 10 tokoh kunci, 3 faksi, 1 lawan politik, dan field cadangan PRD 10.1', () => {
    const run = initRun('seed-awal-1');

    expect(run.blokWarga.length).toBe(4);
    expect(run.tokohKunci.length).toBe(10);
    expect(run.faksi.length).toBe(3);
    expect(run.tokohKunci.filter((t) => t.isLawanPolitik).length).toBe(1);

    // Field cadangan PRD 10.1
    expect(run.jabatan).toBe('RT');
    expect(run.wilayahId).toBe('rt-01');
    expect(run.riwayatJabatan).toEqual([]);
    expect(run.danaBantuan).toEqual({
      saldo: 0,
      jumlahPembelian: 0,
      mingguPembelianTerakhir: null,
    });
    expect(run.bertandaBantuanDana).toBe(false);
  });

  it('deterministik: seed sama dan aksi sama menghasilkan state akhir identik', () => {
    let runA = initRun('determinisme-42');
    let runB = initRun('determinisme-42');

    for (let i = 0; i < 8; i++) {
      runA = akhiriMinggu(runA).run;
      runB = akhiriMinggu(runB).run;
    }

    expect(runA).toEqual(runB);
  });

  it('loop bulanan di minggu ke-4 memproses iuran, biaya operasional, agenda, dan daftar alasan', () => {
    let run = initRun('tes-bulanan');
    const kasAwal = run.kas;

    // Minggu 1 -> 2 -> 3 -> 4
    run = akhiriMinggu(run).run;
    run = akhiriMinggu(run).run;
    run = akhiriMinggu(run).run;
    expect(run.bulan).toBe(1);
    expect(run.minggu).toBe(4);

    // Akhiri minggu ke-4 (trigger loop bulanan)
    const res = akhiriMinggu(run);
    run = res.run;

    expect(run.bulan).toBe(2);
    expect(run.minggu).toBe(1);
    expect(res.ringkasan.agendaBulanan).toBe('Kerja Bakti Bersih Got');

    const adaIuran = res.ringkasan.perubahan.some(
      (p) => p.sumberDaya === 'kas' && p.delta > 0 && p.alasan.includes('Iuran bulanan')
    );
    const adaBiaya = res.ringkasan.perubahan.some(
      (p) =>
        p.sumberDaya === 'kas' &&
        p.delta ===
          -(
            BIAYA_OPERASIONAL_BULANAN.hansip +
            BIAYA_OPERASIONAL_BULANAN.sampah +
            BIAYA_OPERASIONAL_BULANAN.perawatan
          )
    );
    expect(adaIuran).toBe(true);
    expect(adaBiaya).toBe(true);
    expect(run.kas).not.toBe(kasAwal);
  });

  it('menyelesaikan run tepat di akhir minggu ke-48', () => {
    let run = initRun('tes-48-minggu');
    for (let w = 1; w <= 48; w++) {
      expect(run.selesai).toBe(false);
      run = akhiriMinggu(run).run;
    }
    expect(run.selesai).toBe(true);
    expect(run.mingguKe).toBe(48);
    expect(() => akhiriMinggu(run)).toThrow();
  });
});
