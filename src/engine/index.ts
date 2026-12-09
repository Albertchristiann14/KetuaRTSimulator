export * from './schemas';
export * from './rng';
export * from './contentLoader';
export * from './initRun';
export * from './tick';
export * from './cases';
export * from './projects';
export * from './politics';
export * from './election';
export { migrateRunData } from './migration';

import { pilihKasusMingguan, selesaikanOpsiKasus } from './cases';
import { getCasesContent } from './contentLoader';
import { hitungPemilihan } from './election';
import { initRun, InitRunOptions } from './initRun';
import { buatPesanWABaru } from './politics';
import { Run } from './schemas';
import { akhiriMinggu } from './tick';

export function buatRunBaru(seed: string, options: Omit<InitRunOptions, 'kasusPool'> = {}): Run {
  return initRun(seed, { ...options, kasusPool: getCasesContent() });
}

export function akhiriMingguRun(state: Run) {
  return akhiriMinggu(state, getCasesContent(), {
    pilihKasusBerikutnya: pilihKasusMingguan,
    buatPesanWABaru,
    hitungPemilihanAkhir: hitungPemilihan,
  });
}

export function selesaikanKasusRun(state: Run, kasusId: string, opsiId: string) {
  return selesaikanOpsiKasus(state, kasusId, opsiId, getCasesContent());
}
