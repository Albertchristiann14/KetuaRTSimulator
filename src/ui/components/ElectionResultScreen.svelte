<script lang="ts">
  import type { HasilPemilihan, Run } from '../../engine';
  import { ambilMomenPalingAbsurd, downloadShareCardPng } from '../shareCard';
  import { gameStore } from '../store';

  let { run, hasil }: { run: Run; hasil: HasilPemilihan } = $props();
  let mengunduh = $state(false);
  let momenAbsurd = $derived(ambilMomenPalingAbsurd(run));

  async function handleUnduhCard() {
    mengunduh = true;
    try {
      await downloadShareCardPng(run, hasil);
    } finally {
      mengunduh = false;
    }
  }
</script>

<div class="flex flex-1 flex-col justify-between p-4">
  <div class="rounded-2xl border-2 border-[#C9B99F] bg-[#FAF6EE] p-4 shadow-md">
    <div class="flex items-center justify-between">
      <span class="text-xs font-bold uppercase tracking-wider text-[#6B5F55]">
        Pemilihan Ulang Minggu ke-48
      </span>
      <span
        class="stamp-badge rounded px-2 py-0.5 text-xs font-extrabold {hasil.menang
          ? '!border-[#3B7A57] !text-[#3B7A57]'
          : ''}"
      >
        {hasil.menang ? 'TERPILIH LAGI' : 'KALAH'}
      </span>
    </div>

    <div class="mt-4 text-center">
      <div class="text-4xl font-extrabold {hasil.menang ? 'text-[#2E6B47]' : 'text-[#B91C1C]'}">
        {hasil.suaraPemain}%
      </div>
      <div class="text-xs text-[#6B5F55]">Perolehan Suara Warga (Ambang Menang: 50%)</div>
    </div>

    <div class="mt-4 rounded-xl border-2 border-[#D9CBB3] bg-[#F4EAD5] p-3 text-center">
      <div class="text-[11px] font-bold uppercase tracking-wider text-[#C84B31]">
        Gelar Kepemimpinan
      </div>
      <div class="mt-0.5 text-lg font-extrabold text-[#2B2623]">{hasil.gelarNama}</div>
      <p class="mt-1 text-xs text-[#5C534B]">{hasil.gelarDeskripsi}</p>
    </div>

    <div class="mt-4 space-y-1.5 text-xs">
      <div class="flex justify-between border-b border-[#E2D5BE] pb-1">
        <span class="text-[#5C534B]">Kepuasan Blok (45%)</span>
        <span class="font-bold">{hasil.kepuasanBlok}</span>
      </div>
      <div class="flex justify-between border-b border-[#E2D5BE] pb-1">
        <span class="text-[#5C534B]">Dukungan Faksi (35%)</span>
        <span class="font-bold">{hasil.rataDukunganFaksi}</span>
      </div>
      <div class="flex justify-between border-b border-[#E2D5BE] pb-1">
        <span class="text-[#5C534B]">Pengaruh Tokoh Kunci (20%)</span>
        <span class="font-bold">{hasil.pengaruhTokohKunci}</span>
      </div>
      {#if hasil.bonusIntegritas > 0}
        <div class="flex justify-between border-b border-[#E2D5BE] pb-1">
          <span class="text-[#2E6B47] font-semibold">Bonus Integritas (Bebas Suap & Proyek)</span>
          <span class="font-bold text-[#2E6B47]">+{hasil.bonusIntegritas}</span>
        </div>
      {/if}
      <div class="flex justify-between border-b border-[#E2D5BE] pb-1">
        <span class="text-[#5C534B]">Penalti Skandal & Lawan</span>
        <span class="font-bold text-[#B91C1C]">-{hasil.penaltiSkandalLawan}</span>
      </div>
      <div class="flex justify-between pt-1">
        <span class="text-[#5C534B]">Kas Akhir / Kepercayaan</span>
        <span class="font-bold">
          Rp{run.kas.toLocaleString('id-ID')} • {Math.round(run.kepercayaan)}/100
        </span>
      </div>
      <div class="flex justify-between">
        <span class="text-[#5C534B]">Gaya Kepemimpinan</span>
        <span class="font-bold capitalize">{hasil.gayaDominan}</span>
      </div>
    </div>

    <div class="mt-3 rounded-xl border border-[#F59E0B]/50 bg-[#FFFBEB] p-2.5 text-xs">
      <div class="text-[10px] font-extrabold uppercase tracking-wider text-[#B45309]">
        Momen Paling Absurd
      </div>
      <div class="mt-0.5 font-semibold text-[#2B2623]">{momenAbsurd}</div>
    </div>
  </div>

  <div class="mt-3 flex gap-2">
    <button
      type="button"
      disabled={mengunduh}
      onclick={handleUnduhCard}
      class="flex-1 rounded-xl border-2 border-[#2B2623] bg-[#FAF6EE] py-3 text-xs font-extrabold text-[#2B2623] shadow hover:bg-[#EFE5D1] disabled:opacity-50"
    >
      {mengunduh ? 'Menyiapkan...' : '📸 Unduh Share Card PNG'}
    </button>
    <button
      type="button"
      onclick={() => gameStore.mulaiRunBaru()}
      class="flex-1 rounded-xl bg-[#C84B31] py-3 text-xs font-extrabold text-white shadow hover:bg-[#B03E26]"
    >
      Main Periode Baru
    </button>
  </div>
</div>
