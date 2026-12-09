<script lang="ts">
  import { getCalendarByMonth } from "../../engine";
  import type { Run } from "../../engine";
  import { gameStore } from "../store";
  import type { WaktuSuasana } from "./IsometricMap.svelte";

  let {
    run,
    suasana,
    unreadWACount,
    onCycleSuasana,
    onOpenWA,
  }: {
    run: Run;
    suasana: WaktuSuasana;
    unreadWACount: number;
    onCycleSuasana: () => void;
    onOpenWA: () => void;
  } = $props();

  let infoBulan = $derived(getCalendarByMonth(run.bulan));
  let bintang = $derived(
    Math.max(1, Math.min(5, Math.round(run.kepercayaan / 20))),
  );

  function formatKas(kas: number): string {
    const abs = Math.abs(kas);
    const sign = kas < 0 ? "-" : "";
    if (abs >= 1_000_000) {
      return `${sign}Rp${(abs / 1_000_000).toFixed(1).replace(".0", "")}jt`;
    }
    return `${sign}Rp${Math.round(abs / 1_000)}rb`;
  }

  const labelSuasana: Record<WaktuSuasana, string> = {
    siang: "☀️ Siang",
    sore: "🌇 Sore",
    malam: "🌙 Malam",
  };
</script>

<header
  class="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col items-center gap-1.5 px-2.5 pt-2.5"
>
  <!-- Pill Utama Atas bergaya Papi Kos -->
  <div
    class="hud-glass pointer-events-auto flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2 rounded-3xl px-2.5 py-1.5"
  >
    <!-- Badge Kiri (Kuning-Olive khas Papi Kos) -->
    <div class="flex items-center gap-2">
      <div
        class="rounded-2xl border-2 border-[#9A8424] bg-gradient-to-br from-[#F7E97A] to-[#EBD95F] px-3 py-1 leading-tight shadow-md"
      >
        <div class="text-[11px] font-black tracking-wide text-[#2B2623]">
          RT 01 JAYA
        </div>
        <div class="text-[10px] font-bold text-[#4A423B]">
          Mgg {run.mingguKe}/48
        </div>
      </div>

      <!-- Waktu & Tombol Ganti Suasana (Siang/Sore/Malam) -->
      <div class="flex flex-col">
        <div
          class="flex items-center gap-1.5 text-xs font-extrabold text-[#2B2623]"
        >
          <span>Bln {run.bulan}, Mgg {run.minggu}</span>
          <button
            type="button"
            onclick={onCycleSuasana}
            class="rounded-full border border-[#D9CBB3] bg-[#FAF6EE] px-2 py-0.5 text-[10px] font-bold text-[#5C534B] hover:bg-[#EFE5D1] active:scale-95"
            title="Ganti suasana Siang / Sore / Malam"
          >
            {labelSuasana[suasana]}
          </button>
        </div>
        <div class="text-[10px] font-semibold text-[#6B5F55]">
          {infoBulan.namaBulan} • {infoBulan.musim === "hujan"
            ? "🌧️ Hujan"
            : "🌤️ Cerah"}
        </div>
      </div>
    </div>

    <!-- Tengah: Sumber Daya -->
    <div class="flex flex-wrap items-center gap-1.5">
      <div
        class="resource-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold"
      >
        <span>💰</span>
        <span class={run.kas < 0 ? "text-[#B91C1C]" : "text-[#2E6B47]"}>
          {formatKas(run.kas)}
        </span>
      </div>

      <div
        class="resource-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold text-[#B45309]"
      >
        <span>⚡</span>
        <span>{run.energi}/{run.energiMaks}</span>
      </div>

      <div
        class="resource-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold text-[#2B2623]"
      >
        <span
          class="hidden text-[11px] tracking-tighter text-[#F59E0B] md:inline"
        >
          {"★".repeat(bintang)}{"☆".repeat(5 - bintang)}
        </span>
        <span class="md:hidden">⭐</span>
        <span>{Math.round(run.kepercayaan)}</span>
      </div>

      <div
        class="resource-pill hidden items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold text-[#2B2623] sm:flex"
      >
        <span>🏛️</span>
        <span>RW {Math.round(run.reputasiRW)}</span>
      </div>
    </div>

    <!-- Kanan: Lonceng Notif & Menu -->
    <div class="flex items-center gap-1.5">
      <button
        type="button"
        onclick={onOpenWA}
        class="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#F59E0B]/40 bg-[#FEF3C7] text-sm shadow-xs hover:bg-[#FDE68A] active:scale-95"
        aria-label="Notifikasi Grup WA"
      >
        🔔
        {#if unreadWACount > 0}
          <span
            class="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
          >
            {unreadWACount}
          </span>
        {/if}
      </button>

      <button
        type="button"
        onclick={() => gameStore.toggleMenu(true)}
        class="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#D9CBB3] bg-[#FAF6EE] text-sm font-extrabold text-[#2B2623] shadow-xs hover:bg-[#EFE5D1] active:scale-95"
        aria-label="Buka Menu"
      >
        ☰
      </button>
    </div>
  </div>
</header>
