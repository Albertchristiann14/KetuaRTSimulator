import { getProjectsContent } from './contentLoader';
import { Run, RunSchema, VERSI_SKEMA_SAAT_INI } from './schemas';

/**
 * Migrasi save data dari versi skema lama (v0, v1) ke versi terbaru (VERSI_SKEMA_SAAT_INI).
 * Memastikan field cadangan PRD 10.1 dan proyek M2 selalu ada serta tervalidasi Zod.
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

  // Migrasi v0 -> v1: tambahkan field cadangan PRD 10.1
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

  // Migrasi v1 -> v2: buka 20 proyek penuh M2 & field korupsi/audit
  if (versi < 2) {
    data.versiSkema = 2;
    data.jumlahPenggelapan = data.jumlahPenggelapan ?? 0;
    data.terkenaAudit = data.terkenaAudit ?? false;
    const proyekLama = Array.isArray(data.proyek) ? data.proyek : [];
    const masihDummy =
      proyekLama.length < 20 ||
      proyekLama.some(
        (p) => typeof p === 'object' && p !== null && (p as { status?: string }).status === 'segera_hadir_m2'
      );
    if (masihDummy) {
      data.proyek = getProjectsContent().map((p) => ({
        ...p,
        efek: p.efek ? { ...p.efek } : undefined,
      }));
    }
  }

  // Migrasi v2 -> v3: tambahkan pelacakan Event Besar & kasus diabaikan
  if (versi < 3) {
    data.versiSkema = 3;
    data.jumlahKasusDiabaikan = data.jumlahKasusDiabaikan ?? 0;
    data.eventBesarSelesai = data.eventBesarSelesai ?? [];
  }

  return RunSchema.parse(data);
}
