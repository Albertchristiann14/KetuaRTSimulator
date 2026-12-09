import { Run, RunSchema, VERSI_SKEMA_SAAT_INI } from './schemas';

/**
 * Migrasi save data dari versi skema lama ke versi terbaru (VERSI_SKEMA_SAAT_INI).
 * Memastikan field cadangan PRD 10.1 selalu ada dan tervalidasi Zod.
 */
export function migrateRunData(raw: unknown): Run {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format save tidak valid: bukan objek JSON.');
  }

  const data = { ...(raw as Record<string, unknown>) };
  const versi = typeof data.versiSkema === 'number' ? data.versiSkema : 0;

  if (versi > VERSI_SKEMA_SAAT_INI) {
    throw new Error(
      `Versi skema save (${versi}) lebih baru daripada versi aplikasi (${VERSI_SKEMA_SAAT_INI}).`
    );
  }

  // Migrasi dari v0 (pra-skema) ke v1: tambahkan field cadangan PRD 10.1 jika belum ada
  if (versi < 1) {
    data.versiSkema = 1;
    data.jabatan = data.jabatan ?? 'RT';
    data.wilayahId = data.wilayahId ?? 'rt-01';
    data.riwayatJabatan = data.riwayatJabatan ?? [];
    data.danaBantuan = data.danaBantuan ?? {
      saldo: 0,
      jumlahPembelian: 0,
      mingguPembelianTerakhir: null,
    };
    data.bertandaBantuanDana = data.bertandaBantuanDana ?? false;
    data.tagihanSuapMenunggu = data.tagihanSuapMenunggu ?? [];
    data.jumlahHoaksDibiarkan = data.jumlahHoaksDibiarkan ?? 0;
  }

  return RunSchema.parse(data);
}
