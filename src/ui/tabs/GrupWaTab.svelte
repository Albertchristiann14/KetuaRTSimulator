<script lang="ts">
  import type { Run } from '../../engine';
  import { gameStore } from '../store';

  let { run }: { run: Run } = $props();
  let teksPengumuman = $state('');

  function submitPengumuman(e: SubmitEvent) {
    e.preventDefault();
    if (!teksPengumuman.trim()) return;
    gameStore.kirimPengumuman(teksPengumuman);
    teksPengumuman = '';
  }

  let pesanUrut = $derived([...run.pesanWA].reverse());
</script>

<div class="space-y-3 p-3 pb-6">
  <div class="flex items-center justify-between rounded-xl border border-[#D9CBB3] bg-[#E7F3EA] px-3 py-2 text-xs">
    <div>
      <div class="font-extrabold text-[#1E5631]">💬 Grup WA Warga RT 01</div>
      <div class="text-[11px] text-[#3B7A57]">Hoaks yang dibiarkan lama menurunkan kepercayaan!</div>
    </div>
    <span class="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#1E5631]">
      Aksi: {run.aksiWATersisa}/2
    </span>
  </div>

  <!-- Form Pengumuman Cepat -->
  <form onsubmit={submitPengumuman} class="flex gap-1.5">
    <input
      type="text"
      bind:value={teksPengumuman}
      placeholder="Tulis pengumuman RT (1⚡)..."
      class="flex-1 rounded-xl border border-[#C9B99F] bg-white px-3 py-2 text-xs outline-none focus:border-[#3B7A57]"
    />
    <button
      type="submit"
      disabled={run.aksiWATersisa <= 0 || run.energi < 1 || !teksPengumuman.trim()}
      class="rounded-xl bg-[#3B7A57] px-3 py-2 text-xs font-bold text-white disabled:opacity-45"
    >
      Kirim
    </button>
  </form>

  <!-- Feed Chat -->
  <div class="space-y-2.5">
    {#each pesanUrut as msg (msg.id)}
      {@const isRT = msg.pengirimId === 'ketua_rt'}
      <div
        class="rounded-2xl border p-3 shadow-xs {isRT
          ? 'ml-6 border-[#3B7A57]/40 bg-[#ECFDF5]'
          : msg.hoaksAktif
            ? 'mr-2 border-red-400 bg-[#FEF2F2]'
            : 'mr-2 border-[#D9CBB3] bg-white'}"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-extrabold text-[#2B2623]">
            {msg.namaPengirim}
            {#if msg.hoaksAktif}
              <span class="ml-1 rounded bg-red-600 px-1.5 py-0.5 text-[10px] text-white">HOAKS</span>
            {/if}
          </span>
          <span class="text-[10px] text-[#6B5F55]">Mgg {msg.minggu}</span>
        </div>

        <p class="mt-1 text-xs leading-relaxed text-[#2B2623]">{msg.teks}</p>

        {#if msg.statusRespon === 'belum'}
          <div class="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={run.aksiWATersisa <= 0 || run.energi < 1}
              onclick={() => gameStore.tanggapiWA(msg.id, 'klarifikasi')}
              class="rounded-lg bg-[#3B7A57] px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-45"
            >
              Klarifikasi (1⚡)
            </button>
            <button
              type="button"
              disabled={run.aksiWATersisa <= 0 || run.energi < 1}
              onclick={() => gameStore.tanggapiWA(msg.id, 'sindir_halus')}
              class="rounded-lg border border-[#C9B99F] bg-[#FAF6EE] px-2.5 py-1 text-[11px] font-bold text-[#2B2623] disabled:opacity-45"
            >
              Cairkan Suasana (1⚡)
            </button>
            <button
              type="button"
              onclick={() => gameStore.tanggapiWA(msg.id, 'biarkan')}
              class="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#6B5F55] hover:bg-[#EFE5D1]"
            >
              Biarkan
            </button>
          </div>
        {:else if msg.statusRespon !== 'info'}
          <div class="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#6B5F55]">
            Status: {msg.statusRespon}
          </div>
        {/if}
      </div>
    {/each}
  </div>
</div>
