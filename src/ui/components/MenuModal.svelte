<script lang="ts">
  import { gameStore } from '../store';

  let {
    seedSaatIni,
    ukuranTeks,
  }: {
    seedSaatIni: string;
    ukuranTeks: 'normal' | 'besar';
  } = $props();

  let seedBaru = $state('');
  let importText = $state('');
  let exportText = $state('');

  function handleExport() {
    exportText = gameStore.eksporJson();
  }

  function handleImport() {
    if (!importText.trim()) return;
    gameStore.imporJson(importText);
  }
</script>

<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
  <div class="max-h-[88vh] w-full max-w-[400px] overflow-y-auto rounded-2xl border-2 border-[#C9B99F] bg-[#FAF6EE] p-4 shadow-xl">
    <div class="flex items-center justify-between border-b border-[#E2D5BE] pb-2">
      <h2 class="text-base font-extrabold text-[#2B2623]">Menu & Pengaturan</h2>
      <button
        type="button"
        onclick={() => gameStore.toggleMenu(false)}
        class="rounded-lg px-2 py-1 text-xs font-bold text-[#6B5F55] hover:bg-[#EAE0CC]"
      >
        ✕ Tutup
      </button>
    </div>

    <div class="mt-3 space-y-4 text-xs">
      <!-- Ukuran Teks -->
      <div class="rounded-xl border border-[#E2D5BE] bg-white/70 p-3">
        <div class="font-bold text-[#2B2623]">Ukuran Teks</div>
        <div class="mt-2 flex gap-2">
          <button
            type="button"
            onclick={() => gameStore.setUkuranTeks('normal')}
            class="flex-1 rounded-lg border py-1.5 font-semibold {ukuranTeks === 'normal'
              ? 'border-[#C84B31] bg-[#C84B31] text-white'
              : 'border-[#D9CBB3] bg-[#FAF6EE] text-[#2B2623]'}"
          >
            Normal
          </button>
          <button
            type="button"
            onclick={() => gameStore.setUkuranTeks('besar')}
            class="flex-1 rounded-lg border py-1.5 font-semibold {ukuranTeks === 'besar'
              ? 'border-[#C84B31] bg-[#C84B31] text-white'
              : 'border-[#D9CBB3] bg-[#FAF6EE] text-[#2B2623]'}"
          >
            Besar (Nyaman)
          </button>
        </div>
      </div>

      <!-- Run Baru & Seed -->
      <div class="rounded-xl border border-[#E2D5BE] bg-white/70 p-3">
        <div class="font-bold text-[#2B2623]">Mulai Periode Baru</div>
        <p class="mt-0.5 text-[11px] text-[#6B5F55]">
          Seed saat ini: <code class="rounded bg-[#EFE5D1] px-1 font-mono">{seedSaatIni}</code>
        </p>
        <div class="mt-2 flex gap-2">
          <input
            type="text"
            bind:value={seedBaru}
            placeholder="Seed opsional (mis. rt-05)"
            class="flex-1 rounded-lg border border-[#D9CBB3] bg-[#FAF6EE] px-2.5 py-1.5 text-xs outline-none focus:border-[#C84B31]"
          />
          <button
            type="button"
            onclick={() => gameStore.mulaiRunBaru(seedBaru)}
            class="rounded-lg bg-[#C84B31] px-3 py-1.5 font-bold text-white hover:bg-[#B03E26]"
          >
            Mulai
          </button>
        </div>
      </div>

      <!-- Ekspor & Impor Save -->
      <div class="rounded-xl border border-[#E2D5BE] bg-white/70 p-3">
        <div class="font-bold text-[#2B2623]">Ekspor / Impor Save (JSON)</div>
        <p class="mt-0.5 text-[11px] text-[#6B5F55]">
          Progres otomatis tersimpan ke IndexedDB setiap selesai aksi & minggu.
        </p>

        <button
          type="button"
          onclick={handleExport}
          class="mt-2 w-full rounded-lg border border-[#3B7A57] bg-[#ECFDF5] py-1.5 font-bold text-[#166534] hover:bg-[#D1FAE5]"
        >
          Tampilkan JSON Save
        </button>

        {#if exportText}
          <textarea
            readonly
            rows="4"
            value={exportText}
            class="mt-2 w-full rounded-lg border border-[#D9CBB3] bg-[#FAF6EE] p-2 font-mono text-[10px]"
          ></textarea>
        {/if}

        <textarea
          rows="3"
          bind:value={importText}
          placeholder="Tempel JSON save di sini untuk memuat..."
          class="mt-2 w-full rounded-lg border border-[#D9CBB3] bg-[#FAF6EE] p-2 font-mono text-[10px]"
        ></textarea>
        <button
          type="button"
          onclick={handleImport}
          class="mt-1.5 w-full rounded-lg bg-[#2B2623] py-1.5 font-bold text-white hover:bg-[#443D38]"
        >
          Impor Save JSON
        </button>
      </div>
    </div>
  </div>
</div>
