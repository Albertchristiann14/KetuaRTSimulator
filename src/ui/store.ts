import { writable, get } from 'svelte/store';
import {
  akhiriMingguRun,
  AlasanPerubahan,
  buatRunBaru,
  gelapkanKasRT,
  kirimPengumumanWA,
  mulaiProyek,
  responPesanWA,
  RingkasanMinggu,
  Run,
  selesaikanKasusRun,
  selesaikanTagihanSuap,
} from '../engine';
import { exportRunToJson, importRunFromJson, loadRun, saveRun } from '../storage/saveManager';

export type TabId = 'laporan' | 'wa' | 'warga' | 'kas';
export type WaktuSuasana = 'siang' | 'sore' | 'malam';

export interface FloatingItem {
  id: number;
  label: string;
  positif: boolean;
}

export interface UiState {
  run: Run;
  tabAktif: TabId;
  ringkasanModal: RingkasanMinggu | null;
  menuTerbuka: boolean;
  ukuranTeks: 'normal' | 'besar';
  toast: string | null;
  floatingDeltas: FloatingItem[];
  siap: boolean;
}

function formatKasDelta(n: number): string {
  const abs = Math.abs(n);
  const sign = n >= 0 ? '+' : '-';
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}Rp${abs}`;
}

function createInitialStore() {
  const defaultSeed = `rt-${new Date().getFullYear()}`;
  const state = writable<UiState>({
    run: buatRunBaru(defaultSeed),
    tabAktif: 'laporan',
    ringkasanModal: null,
    menuTerbuka: false,
    ukuranTeks: 'normal',
    toast: null,
    floatingDeltas: [],
    siap: false,
  });

  let floatSeq = 1;
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  const showToast = (msg: string) => {
    state.update((s) => ({ ...s, toast: msg }));
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      state.update((s) => ({ ...s, toast: null }));
    }, 2800);
  };

  const pushDeltas = (perubahan: AlasanPerubahan[]) => {
    const items: FloatingItem[] = [];
    for (const p of perubahan) {
      if (p.delta === 0) continue;
      if (p.sumberDaya === 'kas') {
        items.push({ id: floatSeq++, label: formatKasDelta(p.delta), positif: p.delta > 0 });
      } else if (p.sumberDaya === 'kepercayaan') {
        items.push({
          id: floatSeq++,
          label: `${p.delta > 0 ? '+' : ''}${p.delta} Kepercayaan`,
          positif: p.delta > 0,
        });
      } else if (p.sumberDaya === 'reputasiRW') {
        items.push({
          id: floatSeq++,
          label: `${p.delta > 0 ? '+' : ''}${p.delta} Rep. RW`,
          positif: p.delta > 0,
        });
      } else if (p.sumberDaya === 'energi') {
        items.push({
          id: floatSeq++,
          label: `${p.delta} Energi`,
          positif: false,
        });
      }
    }
    if (items.length === 0) return;

    state.update((s) => ({
      ...s,
      floatingDeltas: [...s.floatingDeltas, ...items].slice(-6),
    }));

    const ids = new Set(items.map((i) => i.id));
    setTimeout(() => {
      state.update((s) => ({
        ...s,
        floatingDeltas: s.floatingDeltas.filter((f) => !ids.has(f.id)),
      }));
    }, 1850);
  };

  const persist = async (run: Run) => {
    await saveRun(run);
  };

  return {
    subscribe: state.subscribe,
    async init() {
      const saved = await loadRun();
      const savedTextSize =
        typeof localStorage !== 'undefined' && localStorage.getItem('rt_text_size') === 'besar'
          ? 'besar'
          : 'normal';

      state.update((s) => ({
        ...s,
        run: saved ?? s.run,
        ukuranTeks: savedTextSize,
        siap: true,
      }));
    },
    setTab(tab: TabId) {
      state.update((s) => ({ ...s, tabAktif: tab }));
    },
    toggleMenu(open?: boolean) {
      state.update((s) => ({ ...s, menuTerbuka: open ?? !s.menuTerbuka }));
    },
    setUkuranTeks(ukuran: 'normal' | 'besar') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('rt_text_size', ukuran);
      }
      state.update((s) => ({ ...s, ukuranTeks: ukuran }));
    },
    tutupRingkasan() {
      state.update((s) => ({ ...s, ringkasanModal: null }));
    },
    async pilihOpsiKasus(kasusId: string, opsiId: string) {
      const curr = get(state).run;
      try {
        const res = selesaikanKasusRun(curr, kasusId, opsiId);
        state.update((s) => ({ ...s, run: res.run }));
        pushDeltas(res.hasil.perubahan);
        showToast(res.hasil.pesan);
        await persist(res.run);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memproses kasus');
      }
    },
    async akhiriMinggu() {
      const curr = get(state).run;
      try {
        const res = akhiriMingguRun(curr);
        state.update((s) => ({
          ...s,
          run: res.run,
          ringkasanModal: res.run.selesai ? null : res.ringkasan,
        }));
        pushDeltas(res.ringkasan.perubahan);
        await persist(res.run);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal mengakhiri minggu');
      }
    },
    async tanggapiWA(pesanId: string, aksi: 'klarifikasi' | 'sindir_halus' | 'biarkan') {
      const curr = get(state).run;
      try {
        const res = responPesanWA(curr, pesanId, aksi);
        state.update((s) => ({ ...s, run: res.run }));
        showToast(res.pesanHasil);
        await persist(res.run);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal merespons WA');
      }
    },
    async kirimPengumuman(teks: string) {
      const curr = get(state).run;
      if (!teks.trim()) return;
      try {
        const res = kirimPengumumanWA(curr, teks.trim());
        state.update((s) => ({ ...s, run: res.run }));
        showToast(res.pesanHasil);
        await persist(res.run);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal mengirim pengumuman');
      }
    },
    async tanganiTagihanSuap(utangId: string, penuhi: boolean) {
      const curr = get(state).run;
      try {
        const res = selesaikanTagihanSuap(curr, utangId, penuhi);
        state.update((s) => ({ ...s, run: res.run }));
        showToast(res.pesanHasil);
        await persist(res.run);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memproses tagihan');
      }
    },
    async mulaiProyek(proyekId: string) {
      const curr = get(state).run;
      try {
        const res = mulaiProyek(curr, proyekId);
        state.update((s) => ({ ...s, run: res.run }));
        pushDeltas(res.perubahan);
        showToast(res.pesan);
        await persist(res.run);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memulai proyek');
      }
    },
    async gelapkanKas() {
      const curr = get(state).run;
      try {
        const res = gelapkanKasRT(curr);
        state.update((s) => ({ ...s, run: res.run }));
        pushDeltas(res.perubahan);
        showToast(res.pesan);
        await persist(res.run);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memproses mark-up kas');
      }
    },
    async mulaiRunBaru(seedInput?: string, latarPemain?: string) {
      const seed = seedInput?.trim() || `rt-${Math.floor(Math.random() * 999999)}`;
      const fresh = buatRunBaru(seed, { latarPemain });
      state.update((s) => ({
        ...s,
        run: fresh,
        tabAktif: 'laporan',
        ringkasanModal: null,
        menuTerbuka: false,
      }));
      showToast(`Periode baru dimulai (Seed: ${seed})`);
      await persist(fresh);
    },
    eksporJson(): string {
      return exportRunToJson(get(state).run);
    },
    async imporJson(jsonText: string) {
      try {
        const imported = importRunFromJson(jsonText);
        state.update((s) => ({
          ...s,
          run: imported,
          menuTerbuka: false,
          tabAktif: 'laporan',
        }));
        await persist(imported);
        showToast('Save berhasil diimpor!');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'JSON save tidak valid');
      }
    },
  };
}

export const gameStore = createInitialStore();
