<script lang="ts">
  import { getCalendarByMonth } from '../../engine';
  import type { Run } from '../../engine';
  import { gameStore } from '../store';

  let { run }: { run: Run } = $props();

  let infoBulan = $derived(getCalendarByMonth(run.bulan));

  function formatKas(kas: number): string {
    const abs = Math.abs(kas);
    const sign = kas < 0 ? '-' : '';
    if (abs >= 1_000_000) {
      return `${sign}Rp${(abs / 1_000_000).toFixed(1).replace('.0', '')}jt`;
    }
    return `${sign}Rp${Math.round(abs / 1_000)}rb`;
  }
</script>

<header class="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center px-2.5 pt-2.5">
  <div class="pointer-events-auto flex w-full max-w-[920px] flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE]/95 px-3 py-2 shadow-md backdrop-blur-sm">
    <!-- Kiri: Identitas RT & Waktu -->
    <div class="flex items-center gap-2">
      <span class="stamp-badge rounded-lg px-2 py-0.5 text-[11px] font-extrabold tracking-wide">
        RT 01
      </span>
      <div>
        <div class="text-xs font-extrabold leading-tight text-[#2B2623] sm:text-sm">
          Bln {run.bulan} • Mgg {run.minggu}
          <span class="text-[11px] font-medium text-[#6B5F55]">({run.mingguKe}/48)</span>
        </div>
        <div class="text-[10px] text-[#6B5F55] sm:text-[11px]">
          {infoBulan.namaBulan} • {infoBulan.musim === 'hujan' ? '🌧️ Hujan' : '☀️ Kemarau'}
        </div>
      </div>
    </div>

    <!-- Tengah/Kanan: 4 Sumber Daya dalam Pill -->
    <div class="flex flex-1 flex-wrap items-center justify-end gap-1.5">
      <div class="flex items-center gap-1 rounded-full border border-[#E2D5BE] bg-white px-2.5 py-1 text-[11px] font-bold">
        <span>💰</span>
        <span class={run.kas < 0 ? 'text-[#B91C1C]' : 'text-[#2E6B47]'}>{formatKas(run.kas)}</span>
      </div>
      <div class="flex items-center gap-1 rounded-full border border-[#E2D5BE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#2B2623]">
        <span>⭐</span>
        <span>{Math.round(run.kepercayaan)}</span>
      </div>
      <div class="flex items-center gap-1 rounded-full border border-[#E2D5BE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#B45309]">
        <span>⚡</span>
        <span>{run.energi}/{run.energiMaks}</span>
      </div>
      <div class="hidden items-center gap-1 rounded-full border border-[#E2D5BE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#2B2623] sm:flex">
        <span>🏛️</span>
        <span>RW {Math.round(run.reputasiRW)}</span>
      </div>

      <button
        type="button"
        onclick={() => gameStore.toggleMenu(true)}
        class="rounded-full border border-[#C9B99F] bg-[#EFE5D1] px-2.5 py-1 text-xs font-bold text-[#2B2623] hover:bg-[#E4D6BC] active:scale-95"
        aria-label="Buka Menu"
      >
        ☰
      </button>
    </div>
  </div>
</header>
