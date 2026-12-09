import { beforeEach, describe, expect, it } from 'vitest';
import { akhiriMingguRun, buatRunBaru, migrateRunData, VERSI_SKEMA_SAAT_INI } from '../src/engine';
import {
  clearSavedRun,
  exportRunToJson,
  importRunFromJson,
  loadRun,
  saveRun,
} from '../src/storage/saveManager';

// Mock localStorage untuk environment Node di Vitest
function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[key] = value;
    },
  };
}

describe('Save, Load, Migrasi, & Ekspor/Impor JSON', () => {
  beforeEach(() => {
    (globalThis as unknown as { localStorage: Storage }).localStorage = createMemoryStorage();
  });

  it('saveRun dan loadRun melalui fallback localStorage menyimpan dan memulihkan state identik', async () => {
    let run = buatRunBaru('tes-save-1');
    run = akhiriMingguRun(run).run;

    const backend = await saveRun(run);
    expect(backend).toBe('localstorage');

    const loaded = await loadRun();
    expect(loaded).toEqual(run);

    await clearSavedRun();
    const afterClear = await loadRun();
    expect(afterClear).toBeNull();
  });

  it('ekspor dan impor teks JSON menghasilkan Run identik', () => {
    let run = buatRunBaru('tes-ekspor-1');
    run = akhiriMingguRun(run).run;

    const json = exportRunToJson(run);
    const imported = importRunFromJson(json);
    expect(imported).toEqual(run);
  });

  it('migrateRunData memigrasikan save v0 (tanpa field cadangan PRD 10.1) ke v1', () => {
    const runV1 = buatRunBaru('tes-migrasi');
    const rawV0: Record<string, unknown> = { ...runV1, versiSkema: 0 };
    delete rawV0.jabatan;
    delete rawV0.wilayahId;
    delete rawV0.riwayatJabatan;
    delete rawV0.danaBantuan;
    delete rawV0.bertandaBantuanDana;

    const migrated = migrateRunData(rawV0);
    expect(migrated.versiSkema).toBe(VERSI_SKEMA_SAAT_INI);
    expect(migrated.jabatan).toBe('RT');
    expect(migrated.wilayahId).toBe('rt-01');
    expect(migrated.riwayatJabatan).toEqual([]);
    expect(migrated.danaBantuan).toEqual({
      saldo: 0,
      jumlahPembelian: 0,
      mingguPembelianTerakhir: null,
    });
    expect(migrated.bertandaBantuanDana).toBe(false);
  });

  it('menolak save dengan versiSkema lebih baru dari aplikasi', () => {
    const run = buatRunBaru('tes-versi-masa-depan');
    const future = { ...run, versiSkema: VERSI_SKEMA_SAAT_INI + 5 };
    expect(() => migrateRunData(future)).toThrow();
  });
});
