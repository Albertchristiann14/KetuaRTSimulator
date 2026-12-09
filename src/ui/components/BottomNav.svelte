<script lang="ts">
  import { gameStore } from '../store';
  import type { TabId } from '../store';

  let {
    tabAktif,
    panelTerbuka,
    unreadWACount,
    pendingKasusCount,
    onTogglePanel,
  }: {
    tabAktif: TabId;
    panelTerbuka: boolean;
    unreadWACount: number;
    pendingKasusCount: number;
    onTogglePanel: (tab: TabId) => void;
  } = $props();

  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'laporan', label: 'Laporan', icon: '📋' },
    { id: 'wa', label: 'Grup WA', icon: '💬' },
    { id: 'warga', label: 'Warga', icon: '👥' },
    { id: 'kas', label: 'Kas & Proyek', icon: '📒' },
  ];
</script>

<nav
  class="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-3"
  aria-label="Navigasi Utama"
>
  <div class="pointer-events-auto flex w-full max-w-[430px] items-center gap-1 rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE]/95 p-1.5 shadow-xl backdrop-blur-sm">
    {#each tabs as tab}
      {@const aktif = panelTerbuka && tabAktif === tab.id}
      <button
        type="button"
        onclick={() => {
          gameStore.setTab(tab.id);
          onTogglePanel(tab.id);
        }}
        class="relative flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 text-xs font-semibold transition {aktif
          ? 'bg-[#C84B31] text-white shadow-sm'
          : 'text-[#5C534B] hover:bg-[#EAE0CC]'}"
      >
        <span class="text-base leading-none">{tab.icon}</span>
        <span class="mt-0.5 text-[10px] sm:text-[11px]">{tab.label}</span>

        {#if tab.id === 'wa' && unreadWACount > 0}
          <span
            class="absolute right-1.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
          >
            {unreadWACount}
          </span>
        {/if}

        {#if tab.id === 'laporan' && pendingKasusCount > 0}
          <span
            class="absolute right-1.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B45309] px-1 text-[10px] font-bold text-white"
          >
            {pendingKasusCount}
          </span>
        {/if}
      </button>
    {/each}
  </div>
</nav>
