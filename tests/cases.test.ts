import { describe, expect, it } from 'vitest';
import {
  kasusMemenuhiSyarat,
  pilihKasusMingguan,
  selesaikanOpsiKasus,
} from '../src/engine/cases';
import { getCasesContent } from '../src/engine/contentLoader';
import { initRun } from '../src/engine/initRun';
import { createRng } from '../src/engine/rng';
import { akhiriMinggu } from '../src/engine/tick';

describe('Mesin Kasus, Konten JSON (30+ kasus & 3 rantai eskalasi), & Konsekuensi', () => {
  it('cases.json tervalidasi Zod dengan minimal 30 kasus di seluruh 6 kategori dan 3 rantai eskalasi', () => {
    const cases = getCasesContent();
    expect(cases.length).toBeGreaterThanOrEqual(30);

    const kategoriSet = new Set(cases.map((c) => c.kategori));
    expect(kategoriSet).toEqual(
      new Set(['sosial', 'keamanan', 'lingkungan', 'administrasi', 'kesehatan', 'budaya_agama'])
    );

    const rantaiEskalasi = cases.filter((c) => c.eskalasiJikaDiabaikan !== null);
    expect(rantaiEskalasi.length).toBeGreaterThanOrEqual(3);
  });

  it('mengabaikan kasus bereskalasi menjadwalkan kasus lanjutan ke minggu target', () => {
    const cases = getCasesContent();
    let run = initRun('tes-eskalasi', { kasusPool: cases });

    expect(run.kasusAktif[0]?.kasusId).toBe('ling_sampah_liar');

    // Akhiri minggu 1 tanpa menyelesaikan kasus
    const tick1 = akhiriMinggu(run, cases, { pilihKasusBerikutnya: pilihKasusMingguan });
    run = tick1.run;

    expect(run.antreanKonsekuensi.some((k) => k.tipe === 'eskalasi_kasus')).toBe(true);
    const esk = run.antreanKonsekuensi.find((k) => k.tipe === 'eskalasi_kasus')!;
    expect(esk.payload.idKasusLanjutan).toBe('kes_wabah_dbd');

    // Lanjutkan hingga minggu eksekusi (minggu 4)
    while (run.mingguKe < esk.mingguEksekusi) {
      run = akhiriMinggu(run, cases, { pilihKasusBerikutnya: pilihKasusMingguan }).run;
    }

    // Setelah minggu eksekusi berakhir, minggu berikutnya memunculkan kes_wabah_dbd
    run = akhiriMinggu(run, cases, { pilihKasusBerikutnya: pilihKasusMingguan }).run;
    expect(run.kasusAktif.some((k) => k.kasusId === 'kes_wabah_dbd')).toBe(true);
  });

  it('menerima opsi suap menambah kas instan dan memasukkan tagihan_suap ke antreanKonsekuensi', () => {
    const cases = getCasesContent();
    let run = initRun('tes-suap', { kasusPool: cases });
    const kasSebelum = run.kas;

    // Paksa kasus sos_parkir_kos_liar aktif untuk pengujian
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

    const res = selesaikanOpsiKasus(run, 'sos_parkir_kos_liar', 'suap_juragan_kos', cases);
    run = res.run;

    expect(run.kas).toBe(kasSebelum + 750000);
    expect(run.utangPolitik.length).toBe(1);
    expect(run.utangPolitik[0].status).toBe('aktif');
    expect(run.antreanKonsekuensi.some((k) => k.tipe === 'tagihan_suap')).toBe(true);
  });

  it('kasus dengan syarat hanyaEskalasi tidak muncul di undian reguler', () => {
    const cases = getCasesContent();
    const run = initRun('tes-syarat', { kasusPool: cases });
    const eskalasiDef = cases.find((c) => c.id === 'kes_wabah_dbd')!;
    expect(kasusMemenuhiSyarat(eskalasiDef, run)).toBe(false);

    const rng = createRng(run.rngState);
    const dipilih = pilihKasusMingguan(run, cases, rng, []);
    expect(dipilih.length).toBeGreaterThanOrEqual(2);
    expect(dipilih.every((k) => k.kasusId !== 'kes_wabah_dbd')).toBe(true);
  });
});
