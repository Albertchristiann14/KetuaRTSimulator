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

<header class="sticky top-0 z-30 border-b-2 border-[#D9CBB3] bg-[#F6EEDF] px-3 py-2.5 shadow-sm">
  <div class="flex items-center justify-between gap-2">
    <div class="flex items-center gap-2">
      <span class="stamp-badge rounded px-1.5 py-0.5 text-[11px] font-extrabold tracking-wide">
        RT 01
      </span>
      <div>
        <div class="text-sm font-bold leading-tight text-[#2B2623]">
          Bln {run.bulan} • Mgg {run.minggu}
          <span class="ml-1 text-xs font-medium text-[#6B5F55]">({run.mingguKe}/48)</span>
        </div>
        <div class="text-[11px] text-[#6B5F55]">
          {infoBulan.namaBulan} • {infoBulan.musim === 'hujan' ? '🌧️ Musim Hujan' : '☀️ Kemarau'}
        </div>
      </div>
    </div>

    <button
      type="button"
      onclick={() => gameStore.toggleMenu(true)}
      class="rounded-lg border border-[#C9B99F] bg-[#FAF6EE] px-2.5 py-1.5 text-xs font-semibold text-[#2B2623] hover:bg-[#EFE5D1] active:scale-95"
      aria-label="Buka Menu"
    >
      ☰ Menu
    </button>
  </div>

  <div class="mt-2 grid grid-cols-4 gap-1.5 text-center">
    <div class="rounded-lg border border-[#E2D5BE] bg-[#FAF6EE] px-1.5 py-1">
      <div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B5F55]">Kas</div>
      <div class="text-xs font-bold {run.kas < 0 ? 'text-[#B91C1C]' : 'text-[#2E6B47]'}">
        {formatKas(run.kas)}
      </div>
    </div>
    <div class="rounded-lg border border-[#E2D5BE] bg-[#FAF6EE] px-1.5 py-1">
      <div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B5F55]">Percaya</div>
      <div class="text-xs font-bold text-[#2B2623]">{Math.round(run.kepercayaan)}/100</div>
    </div>
    <div class="rounded-lg border border-[#E2D5BE] bg-[#FAF6EE] px-1.5 py-1">
      <div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B5F55]">Energi</div>
      <div class="text-xs font-bold text-[#B45309]">⚡ {run.energi}/{run.energiMaks}</div>
    </div>
    <div class="rounded-lg border border-[#E2D5BE] bg-[#FAF6EE] px-1.5 py-1">
      <div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B5F55]">Rep. RW</div>
      <div class="text-xs font-bold text-[#2B2623]">{Math.round(run.reputasiRW)}/100</div>
    </div>
  </div>
</header>
