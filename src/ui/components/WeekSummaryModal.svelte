<script lang="ts">
  import type { RingkasanMinggu } from '../../engine';
  import { gameStore } from '../store';

  let { ringkasan }: { ringkasan: RingkasanMinggu } = $props();

  function formatDelta(sumberDaya: string, delta: number): string {
    if (sumberDaya === 'kas') {
      const sign = delta >= 0 ? '+' : '-';
      return `${sign}Rp${Math.abs(delta).toLocaleString('id-ID')}`;
    }
    return `${delta > 0 ? '+' : ''}${delta}`;
  }
</script>

<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
  <div class="max-h-[85vh] w-full max-w-[400px] overflow-y-auto rounded-2xl border-2 border-[#C9B99F] bg-[#FAF6EE] p-4 shadow-xl">
    <div class="flex items-center justify-between border-b border-[#E2D5BE] pb-2">
      <div>
        <div class="text-xs font-bold uppercase tracking-wider text-[#C84B31]">
          Catatan Akhir Minggu
        </div>
        <h2 class="text-lg font-extrabold text-[#2B2623]">
          Bulan {ringkasan.bulan} • Minggu {ringkasan.minggu}
        </h2>
      </div>
      <span class="stamp-badge rounded px-2 py-0.5 text-xs font-extrabold">SELESAI</span>
    </div>

    {#if ringkasan.agendaBulanan}
      <div class="mt-3 rounded-xl border border-[#3B7A57]/40 bg-[#ECFDF5] p-2.5 text-xs text-[#166534]">
        <span class="font-bold">📅 Agenda Bulanan:</span> {ringkasan.agendaBulanan}
      </div>
    {/if}

    {#if ringkasan.catatan.length > 0}
      <div class="mt-3 space-y-1.5">
        <div class="text-xs font-bold uppercase text-[#6B5F55]">Kejadian Penting</div>
        {#each ringkasan.catatan as item}
          <div class="rounded-lg border border-[#E5C07B] bg-[#FFFBEB] px-2.5 py-1.5 text-xs text-[#92400E]">
            ⚠️ {item}
          </div>
        {/each}
      </div>
    {/if}

    <div class="mt-3 space-y-1.5">
      <div class="text-xs font-bold uppercase text-[#6B5F55]">Rincian Perubahan</div>
      {#if ringkasan.perubahan.length === 0}
        <p class="text-xs italic text-[#6B5F55]">Minggu berjalan tenang tanpa perubahan besar.</p>
      {:else}
        {#each ringkasan.perubahan as p}
          <div class="flex items-start justify-between gap-2 rounded-lg border border-[#E2D5BE] bg-white/70 px-2.5 py-1.5 text-xs">
            <span class="text-[#2B2623]">{p.alasan}</span>
            <span class="shrink-0 font-bold {p.delta >= 0 ? 'text-[#2E6B47]' : 'text-[#B91C1C]'}">
              {formatDelta(p.sumberDaya, p.delta)}
            </span>
          </div>
        {/each}
      {/if}
    </div>

    <button
      type="button"
      onclick={() => gameStore.tutupRingkasan()}
      class="mt-4 w-full rounded-xl bg-[#C84B31] py-2.5 text-sm font-bold text-white shadow hover:bg-[#B03E26] active:scale-[0.99]"
    >
      Lanjut ke Minggu Berikutnya
    </button>
  </div>
</div>
