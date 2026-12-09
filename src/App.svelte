<script lang="ts">
  import { onMount } from 'svelte';
  import BottomNav from './ui/components/BottomNav.svelte';
  import DesktopSummaryPanel from './ui/components/DesktopSummaryPanel.svelte';
  import ElectionResultScreen from './ui/components/ElectionResultScreen.svelte';
  import FloatingDelta from './ui/components/FloatingDelta.svelte';
  import HeaderBar from './ui/components/HeaderBar.svelte';
  import MenuModal from './ui/components/MenuModal.svelte';
  import WeekSummaryModal from './ui/components/WeekSummaryModal.svelte';
  import { gameStore } from './ui/store';
  import GrupWaTab from './ui/tabs/GrupWaTab.svelte';
  import KasProyekTab from './ui/tabs/KasProyekTab.svelte';
  import LaporanTab from './ui/tabs/LaporanTab.svelte';
  import WargaTab from './ui/tabs/WargaTab.svelte';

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
</script>

<div class="min-h-dvh w-full bg-[#EBE1CD] lg:px-6 lg:py-5">
  <div class="mx-auto flex w-full max-w-[440px] flex-col items-start justify-center gap-6 lg:max-w-[860px] lg:flex-row">
    <!-- Kolom Utama Mobile-First (Buku Catatan Pak RT) -->
    <div
      class="notebook-paper flex min-h-dvh w-full flex-col border-x border-[#D9CBB3] shadow-lg lg:h-[calc(100dvh-2.5rem)] lg:min-h-0 lg:w-[460px] lg:shrink-0 lg:overflow-hidden lg:rounded-2xl lg:border-2 {state.ukuranTeks === 'besar'
        ? 'text-[15px]'
        : 'text-sm'}"
    >
      <HeaderBar run={state.run} />

      <FloatingDelta items={state.floatingDeltas} />

      {#if state.toast}
        <div class="pointer-events-none fixed bottom-20 left-1/2 z-40 w-[90%] max-w-[380px] -translate-x-1/2 rounded-xl bg-[#2B2623] px-3 py-2 text-center text-xs font-semibold text-white shadow-lg">
          {state.toast}
        </div>
      {/if}

      <main class="flex-1 lg:overflow-y-auto">
        {#if state.run.selesai && state.run.hasilPemilihan}
          <ElectionResultScreen run={state.run} hasil={state.run.hasilPemilihan} />
        {:else if state.tabAktif === 'laporan'}
          <LaporanTab run={state.run} />
        {:else if state.tabAktif === 'wa'}
          <GrupWaTab run={state.run} />
        {:else if state.tabAktif === 'warga'}
          <WargaTab run={state.run} />
        {:else if state.tabAktif === 'kas'}
          <KasProyekTab run={state.run} />
        {/if}
      </main>

      {#if !state.run.selesai}
        <BottomNav
          tabAktif={state.tabAktif}
          {unreadWACount}
          {pendingKasusCount}
        />
      {/if}
    </div>

    <!-- Panel Ringkasan Opsional di Desktop (PRD Bagian 8) -->
    <DesktopSummaryPanel run={state.run} />
  </div>

  {#if state.ringkasanModal}
    <WeekSummaryModal ringkasan={state.ringkasanModal} />
  {/if}

  {#if state.menuTerbuka}
    <MenuModal seedSaatIni={state.run.seed} ukuranTeks={state.ukuranTeks} />
  {/if}
</div>
