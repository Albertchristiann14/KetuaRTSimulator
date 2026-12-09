<script lang="ts">
  import { gameStore } from '../store';
  import type { TabId } from '../store';

  let {
    tabAktif,
    panelTerbuka,
    mingguKe,
    unreadWACount,
    pendingKasusCount,
    onTogglePanel,
  }: {
    tabAktif: TabId;
    panelTerbuka: boolean;
    mingguKe: number;
    unreadWACount: number;
    pendingKasusCount: number;
    onTogglePanel: (tab: TabId) => void;
  } = $props();
</script>

<nav
  class="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-3"
  aria-label="Navigasi Utama"
>
  <div class="nav-dock-glass pointer-events-auto flex items-end gap-1.5 rounded-3xl px-2 py-2 sm:gap-2">
    <!-- Laporan -->
    <button
      type="button"
      onclick={() => {
        gameStore.setTab('laporan');
        onTogglePanel('laporan');
      }}
      class="relative flex h-14 w-16 flex-col items-center justify-center rounded-2xl border-2 shadow-lg transition active:scale-95 sm:w-18 {panelTerbuka && tabAktif === 'laporan'
        ? 'border-[#C84B31] bg-[#FFF5F2] text-[#C84B31]'
        : 'border-[#D9CBB3] bg-white/95 text-[#2B2623] hover:bg-[#FAF6EE]'}"
    >
      <span class="text-xl leading-none">📋</span>
      <span class="mt-1 text-[10px] font-extrabold">Laporan</span>
      {#if pendingKasusCount > 0}
        <span class="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#DC2626] px-1 text-[10px] font-black text-white">
          {pendingKasusCount}
        </span>
      {/if}
    </button>

    <!-- Grup WA -->
    <button
      type="button"
      onclick={() => {
        gameStore.setTab('wa');
        onTogglePanel('wa');
      }}
      class="relative flex h-14 w-16 flex-col items-center justify-center rounded-2xl border-2 shadow-lg transition active:scale-95 sm:w-18 {panelTerbuka && tabAktif === 'wa'
        ? 'border-[#3B7A57] bg-[#ECFDF5] text-[#166534]'
        : 'border-[#D9CBB3] bg-white/95 text-[#2B2623] hover:bg-[#FAF6EE]'}"
    >
      <span class="text-xl leading-none">💬</span>
      <span class="mt-1 text-[10px] font-extrabold">Grup WA</span>
      {#if unreadWACount > 0}
        <span class="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#DC2626] px-1 text-[10px] font-black text-white">
          {unreadWACount}
        </span>
      {/if}
    </button>

    <!-- Tombol Tengah Menonjol (Kuning Emas ala Papi Kos) untuk Akhiri Minggu -->
    <button
      type="button"
      onclick={() => gameStore.akhiriMinggu()}
      class="nav-cta-pulse flex h-16 w-20 flex-col items-center justify-center rounded-2xl border-2 border-[#B45309] bg-gradient-to-b from-[#FDE047] via-[#FBBF24] to-[#F59E0B] text-[#2B2623] shadow-xl transition hover:brightness-105 active:scale-95 sm:w-24"
    >
      <span class="text-xl leading-none">{mingguKe === 48 ? '🗳️' : '⏭️'}</span>
      <span class="mt-0.5 text-[10px] font-black leading-tight">
        {mingguKe === 48 ? 'Pemilihan!' : `Akhiri Mgg`}
      </span>
    </button>

    <!-- Warga -->
    <button
      type="button"
      onclick={() => {
        gameStore.setTab('warga');
        onTogglePanel('warga');
      }}
      class="relative flex h-14 w-16 flex-col items-center justify-center rounded-2xl border-2 shadow-lg transition active:scale-95 sm:w-18 {panelTerbuka && tabAktif === 'warga'
        ? 'border-[#C84B31] bg-[#FFF5F2] text-[#C84B31]'
        : 'border-[#D9CBB3] bg-white/95 text-[#2B2623] hover:bg-[#FAF6EE]'}"
    >
      <span class="text-xl leading-none">👥</span>
      <span class="mt-1 text-[10px] font-extrabold">Warga</span>
    </button>

    <!-- Kas & Proyek -->
    <button
      type="button"
      onclick={() => {
        gameStore.setTab('kas');
        onTogglePanel('kas');
      }}
      class="relative flex h-14 w-16 flex-col items-center justify-center rounded-2xl border-2 shadow-lg transition active:scale-95 sm:w-18 {panelTerbuka && tabAktif === 'kas'
        ? 'border-[#C84B31] bg-[#FFF5F2] text-[#C84B31]'
        : 'border-[#D9CBB3] bg-white/95 text-[#2B2623] hover:bg-[#FAF6EE]'}"
    >
      <span class="text-xl leading-none">📒</span>
      <span class="mt-1 text-[10px] font-extrabold">Kas</span>
    </button>
  </div>
</nav>
