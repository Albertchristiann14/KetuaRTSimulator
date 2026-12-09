import { describe, expect, it } from 'vitest';
import { createRng, hashSeed, nextMulberry32 } from '../src/engine/rng';
import { RunSchema, VERSI_SKEMA_SAAT_INI } from '../src/engine/schemas';

describe('Mulberry32 Seeded RNG', () => {
  it('menghasilkan urutan identik untuk seed string yang sama', () => {
    const rngA = createRng('rt-05-jaya');
    const rngB = createRng('rt-05-jaya');

    const seqA = Array.from({ length: 20 }, () => rngA.next());
    const seqB = Array.from({ length: 20 }, () => rngB.next());

    expect(seqA).toEqual(seqB);
  });

  it('menghasilkan urutan berbeda untuk seed yang berbeda', () => {
    const rngA = createRng('seed-satu');
    const rngB = createRng('seed-dua');

    const seqA = Array.from({ length: 10 }, () => rngA.next());
    const seqB = Array.from({ length: 10 }, () => rngB.next());

    expect(seqA).not.toEqual(seqB);
  });

  it('dapat melanjutkan state secara deterministik dari getState()', () => {
    const rngA = createRng('lanjut-state');
    for (let i = 0; i < 5; i++) rngA.next();
    const savedState = rngA.getState();

    const rngB = createRng(savedState);
    expect(rngA.next()).toBe(rngB.next());
    expect(rngA.int(1, 100)).toBe(rngB.int(1, 100));
  });

  it('selalu menghasilkan nilai dalam rentang [0, 1) dan int inklusif', () => {
    const rng = createRng(12345);
    for (let i = 0; i < 500; i++) {
      const val = rng.next();
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);

      const n = rng.int(3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
  });

  it('hashSeed dan nextMulberry32 murni tanpa mutasi', () => {
    const h = hashSeed('uji');
    const r1 = nextMulberry32(h);
    const r2 = nextMulberry32(h);
    expect(r1).toEqual(r2);
  });
});

describe('Skema Zod Entitas', () => {
  it('memvalidasi versi skema dan struktur Run minimal dengan field cadangan PRD 10.1', () => {
    const sampleRun = {
      seed: 'tes-1',
      rngState: 123456,
      versiSkema: VERSI_SKEMA_SAAT_INI,
      tipeRT: 'standar',
      latarPemain: 'warga_biasa',
      bulan: 1,
      minggu: 1,
      mingguKe: 1,
      kas: 2500000,
      kepercayaan: 52,
      energi: 5,
      energiMaks: 5,
      reputasiRW: 50,
      skorGaya: { bijak: 0, populis: 0, tegas: 0, oportunis: 0, idealis: 0 },
      utangPolitik: [],
      antreanKonsekuensi: [],
      riwayatKeputusan: [],
      jabatan: 'RT',
      wilayahId: 'rt-01',
      riwayatJabatan: [],
      danaBantuan: { saldo: 0, jumlahPembelian: 0, mingguPembelianTerakhir: null },
      bertandaBantuanDana: false,
      blokWarga: [],
      tokohKunci: [],
      relasi: [],
      faksi: [],
      kasusAktif: [],
      kasusSelesaiIds: [],
      pesanWA: [],
      aksiWATersisa: 2,
      proyek: [],
      ringkasanTerakhir: null,
      hasilPemilihan: null,
      selesai: false,
    };

    const parsed = RunSchema.safeParse(sampleRun);
    expect(parsed.success).toBe(true);
  });
});
