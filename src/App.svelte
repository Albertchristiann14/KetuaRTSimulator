<script lang="ts">
  import { onMount } from 'svelte';
  import BottomNav from './ui/components/BottomNav.svelte';
  import ElectionResultScreen from './ui/components/ElectionResultScreen.svelte';
  import FloatingDelta from './ui/components/FloatingDelta.svelte';
  import HeaderBar from './ui/components/HeaderBar.svelte';
  import IsometricMap from './ui/components/IsometricMap.svelte';
  import MenuModal from './ui/components/MenuModal.svelte';
  import WeekSummaryModal from './ui/components/WeekSummaryModal.svelte';
  import { gameStore } from './ui/store';
  import type { TabId } from './ui/store';
  import GrupWaTab from './ui/tabs/GrupWaTab.svelte';
  import KasProyekTab from './ui/tabs/KasProyekTab.svelte';
  import LaporanTab from './ui/tabs/LaporanTab.svelte';
  import WargaTab from './ui/tabs/WargaTab.svelte';

  let panelTerbuka = $state(true);

  onMount(() => {
    gameStore.init();
  });

  let state = $derived($gameStore);
  let unreadWACount = $derived(
    state.run.pesanWA.filter((p) => p.statusRespon === 'belum').length
  );
  let pendingKasusCount = $derived(
    state.run.kasusAktif.filter((k) => k.status === 'menunggu').length
  );

  function handleTogglePanel(tab: TabId) {
    if (panelTerbuka && state.tabAktif === tab) {
      panelTerbuka = false;
    } else {
      panelTerbuka = true;
    }
  }
</script>

<div
  class="relative h-dvh w-screen overflow-hidden bg-[#96C5DB] {state.ukuranTeks === 'besar'
    ? 'text-[15px]'
    : 'text-sm'}"
>
  <!-- Dunia 2D Isometrik Full-Bleed -->
  <IsometricMap
    run={state.run}
    onSelectBlock={() => {
      gameStore.setTab('warga');
      panelTerbuka = true;
    }}
    onOpenLaporan={() => {
      gameStore.setTab('laporan');
      panelTerbuka = true;
    }}
  />

  <!-- HUD Atas Mengambang -->
  <HeaderBar run={state.run} />

  <FloatingDelta items={state.floatingDeltas} />

  {#if state.toast}
    <div class="pointer-events-none fixed left-1/2 top-20 z-40 w-[90%] max-w-[380px] -translate-x-1/2 rounded-xl bg-[#2B2623]/95 px-3 py-2 text-center text-xs font-semibold text-white shadow-lg">
      {state.toast}
    </div>
  {/if}

  <!-- Layar Pemilihan Selesai (Full Overlay) -->
  {#if state.run.selesai && state.run.hasilPemilihan}
    <div class="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4">
      <div class="max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-2xl">
        <ElectionResultScreen run={state.run} hasil={state.run.hasilPemilihan} />
      </div>
    </div>
  {:else if panelTerbuka}
    <!-- Panel Drawer Mengambang (Bottom-sheet di Mobile, Sisi Kanan di Desktop) -->
    <section
      class="notebook-paper fixed inset-x-2 bottom-20 z-20 flex max-h-[56dvh] flex-col overflow-hidden rounded-2xl border-2 border-[#D9CBB3] shadow-2xl lg:inset-x-auto lg:bottom-20 lg:right-5 lg:top-20 lg:max-h-none lg:w-[420px]"
    >
      <div class="flex items-center justify-between border-b border-[#D9CBB3] bg-[#F6EEDF]/95 px-3.5 py-2">
        <span class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
          {state.tabAktif === 'laporan'
            ? '📋 Buku Laporan'
            : state.tabAktif === 'wa'
              ? '💬 Grup WA Warga'
              : state.tabAktif === 'warga'
                ? '👥 Warga & Faksi'
                : '📒 Kas & Proyek'}
        </span>
        <button
          type="button"
          onclick={() => (panelTerbuka = false)}
          class="rounded-full border border-[#C9B99F] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#5C534B] hover:bg-[#EFE5D1]"
        >
          ▾ Lihat Peta
        </button>
      </div>

      <div class="flex-1 overflow-y-auto">
        {#if state.tabAktif === 'laporan'}
          <LaporanTab run={state.run} />
        {:else if state.tabAktif === 'wa'}
          <GrupWaTab run={state.run} />
        {:else if state.tabAktif === 'warga'}
          <WargaTab run={state.run} />
        {:else if state.tabAktif === 'kas'}
          <KasProyekTab run={state.run} />
        {/if}
      </div>
    </section>
  {/if}

  {#if !state.run.selesai}
    <BottomNav
      tabAktif={state.tabAktif}
      {panelTerbuka}
      {unreadWACount}
      {pendingKasusCount}
      onTogglePanel={handleTogglePanel}
    />
  {/if}

  {#if state.ringkasanModal}
    <WeekSummaryModal ringkasan={state.ringkasanModal} />
  {/if}

  {#if state.menuTerbuka}
    <MenuModal seedSaatIni={state.run.seed} ukuranTeks={state.ukuranTeks} />
  {/if}
</div>
