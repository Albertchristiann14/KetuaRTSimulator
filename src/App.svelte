<script lang="ts">
  import { onMount } from 'svelte';
  import BottomNav from './ui/components/BottomNav.svelte';
  import ElectionResultScreen from './ui/components/ElectionResultScreen.svelte';
  import FloatingDelta from './ui/components/FloatingDelta.svelte';
  import HeaderBar from './ui/components/HeaderBar.svelte';
  import IsometricMap from './ui/components/IsometricMap.svelte';
  import type { WaktuSuasana } from './ui/components/IsometricMap.svelte';
  import MenuModal from './ui/components/MenuModal.svelte';
  import WeekSummaryModal from './ui/components/WeekSummaryModal.svelte';
  import { gameStore } from './ui/store';
  import type { TabId } from './ui/store';
  import GrupWaTab from './ui/tabs/GrupWaTab.svelte';
  import KasProyekTab from './ui/tabs/KasProyekTab.svelte';
  import LaporanTab from './ui/tabs/LaporanTab.svelte';
  import WargaTab from './ui/tabs/WargaTab.svelte';

  // Mulai dengan peta isometrik terbuka penuh agar langsung memikat; klik pin/tab untuk buka drawer
  let panelTerbuka = $state(false);
  let suasana: WaktuSuasana = $state('siang');
  let kabarDitutup = $state(false);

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

  function cycleSuasana() {
    suasana = suasana === 'siang' ? 'sore' : suasana === 'sore' ? 'malam' : 'siang';
  }
</script>

<div
  class="relative h-dvh w-screen overflow-hidden bg-[#1D2F52] {state.ukuranTeks === 'besar'
    ? 'text-[15px]'
    : 'text-sm'}"
>
  <!-- Dunia 2D Isometrik Full-Bleed bergaya Papi Kos -->
  <IsometricMap
    run={state.run}
    {suasana}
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
  <HeaderBar
    run={state.run}
    {suasana}
    {unreadWACount}
    onCycleSuasana={cycleSuasana}
    onOpenWA={() => {
      gameStore.setTab('wa');
      panelTerbuka = true;
    }}
  />

  <FloatingDelta items={state.floatingDeltas} />

  <!-- Kartu KABAR mengambang di bawah header (ala Papi Kos) -->
  {#if state.toast}
    <div class="pointer-events-none fixed left-1/2 top-20 z-40 w-[92%] max-w-[420px] -translate-x-1/2 rounded-2xl border-2 border-[#D9CBB3] bg-white/95 px-4 py-2.5 shadow-xl backdrop-blur-sm">
      <div class="text-[10px] font-extrabold uppercase tracking-wider text-[#6B5F55]">Kabar RT</div>
      <div class="mt-0.5 text-xs font-bold text-[#2B2623]">📢 {state.toast}</div>
    </div>
  {:else if state.run.mingguKe === 1 && !kabarDitutup && !panelTerbuka}
    <div class="fixed left-1/2 top-20 z-20 flex w-[92%] max-w-[420px] -translate-x-1/2 items-start justify-between gap-2 rounded-2xl border-2 border-[#D9CBB3] bg-white/95 px-4 py-2.5 shadow-xl backdrop-blur-sm">
      <div>
        <div class="text-[10px] font-extrabold uppercase tracking-wider text-[#C84B31]">
          Kabar Hari Pertama
        </div>
        <div class="mt-0.5 text-xs font-bold text-[#2B2623]">
          👋 Selamat datang Pak RT! Klik pin kuning ❗ di peta atau buka <strong>Laporan</strong> & <strong>Grup WA</strong> di bawah.
        </div>
      </div>
      <button
        type="button"
        onclick={() => (kabarDitutup = true)}
        class="rounded-lg px-1.5 py-0.5 text-xs font-bold text-[#6B5F55] hover:bg-[#EFE5D1]"
        aria-label="Tutup kabar"
      >
        ✕
      </button>
    </div>
  {/if}

  <!-- Layar Pemilihan Selesai (Full Overlay) -->
  {#if state.run.selesai && state.run.hasilPemilihan}
    <div class="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
      <div class="max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-2xl">
        <ElectionResultScreen run={state.run} hasil={state.run.hasilPemilihan} />
      </div>
    </div>
  {:else if panelTerbuka}
    <!-- Panel Drawer Mengambang (Bottom-sheet di Mobile, Sisi Kanan di Desktop) -->
    <section
      class="notebook-paper panel-rise fixed inset-x-2 bottom-24 z-20 flex max-h-[58dvh] flex-col overflow-hidden rounded-3xl border-2 border-[#D9CBB3] lg:inset-x-auto lg:bottom-24 lg:right-5 lg:top-20 lg:max-h-none lg:w-[420px]"
    >
      <div class="flex items-center justify-between border-b border-[#D9CBB3] bg-gradient-to-r from-[#F6EEDF] to-[#FAF6EE] px-4 py-2.5">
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
          ▾ Tutup Panel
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
      mingguKe={state.run.mingguKe}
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
