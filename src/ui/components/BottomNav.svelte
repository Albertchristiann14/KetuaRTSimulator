<script lang="ts">
  import { gameStore } from '../store';
  import type { TabId } from '../store';

  let {
    tabAktif,
    unreadWACount,
    pendingKasusCount,
  }: {
    tabAktif: TabId;
    unreadWACount: number;
    pendingKasusCount: number;
  } = $props();

  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'laporan', label: 'Laporan', icon: '📋' },
    { id: 'wa', label: 'Grup WA', icon: '💬' },
    { id: 'warga', label: 'Warga', icon: '👥' },
    { id: 'kas', label: 'Kas & Proyek', icon: '📒' },
  ];
</script>

<nav
  class="sticky bottom-0 z-30 border-t-2 border-[#D9CBB3] bg-[#F6EEDF] px-2 py-1.5"
  aria-label="Navigasi Utama"
>
  <div class="grid grid-cols-4 gap-1">
    {#each tabs as tab}
      {@const aktif = tabAktif === tab.id}
      <button
        type="button"
        onclick={() => gameStore.setTab(tab.id)}
        class="relative flex flex-col items-center justify-center rounded-xl py-1.5 text-xs font-semibold transition {aktif
          ? 'bg-[#C84B31] text-white shadow-sm'
          : 'text-[#5C534B] hover:bg-[#EAE0CC]'}"
      >
        <span class="text-base leading-none">{tab.icon}</span>
        <span class="mt-0.5 text-[11px]">{tab.label}</span>

        {#if tab.id === 'wa' && unreadWACount > 0}
          <span
            class="absolute right-2 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
          >
            {unreadWACount}
          </span>
        {/if}

        {#if tab.id === 'laporan' && pendingKasusCount > 0}
          <span
            class="absolute right-2 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B45309] px-1 text-[10px] font-bold text-white"
          >
            {pendingKasusCount}
          </span>
        {/if}
      </button>
    {/each}
  </div>
</nav>
