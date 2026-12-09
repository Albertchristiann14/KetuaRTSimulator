<script lang="ts">
  import { getCalendarByMonth } from '../../engine';
  import type { Run } from '../../engine';

  let { run }: { run: Run } = $props();

  let infoBulan = $derived(getCalendarByMonth(run.bulan));
  let totalKK = $derived(run.blokWarga.reduce((acc, b) => acc + b.jumlahKK, 0));
  let utangAktif = $derived(run.utangPolitik.filter((u) => u.status === 'aktif'));
</script>

<aside class="hidden lg:flex lg:w-[360px] lg:flex-col lg:gap-3">
  <!-- Kartu Identitas Meja Pak RT -->
  <div class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-4 shadow-sm">
    <div class="flex items-center justify-between border-b border-[#E2D5BE] pb-2">
      <div>
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-[#C84B31]">
          Meja Kerja Pak RT
        </div>
        <h2 class="text-base font-extrabold text-[#2B2623]">Ringkasan Wilayah RT 01</h2>
      </div>
      <span class="stamp-badge rounded px-2 py-0.5 text-[11px] font-extrabold">
        {totalKK} KK
      </span>
    </div>

    <div class="mt-3 space-y-1.5 text-xs">
      <div class="flex justify-between">
        <span class="text-[#6B5F55]">Event Musiman</span>
        <span class="font-bold text-[#2B2623]">{infoBulan.eventMusiman}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-[#6B5F55]">Agenda Bulan {run.bulan}</span>
        <span class="font-bold text-[#2B2623]">{infoBulan.agendaRutin}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-[#6B5F55]">Kas RT</span>
        <span class="font-bold {run.kas < 0 ? 'text-[#B91C1C]' : 'text-[#2E6B47]'}">
          Rp{run.kas.toLocaleString('id-ID')}
        </span>
      </div>
    </div>
  </div>

  <!-- Ringkasan 3 Faksi -->
  <div class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-4 shadow-sm">
    <div class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
      Dukungan 3 Faksi
    </div>
    <div class="mt-2.5 space-y-2">
      {#each run.faksi as f}
        <div>
          <div class="flex justify-between text-xs font-bold text-[#2B2623]">
            <span>{f.nama}</span>
            <span>{Math.round(f.dukungan)}%</span>
          </div>
          <div class="mt-1 h-2 overflow-hidden rounded-full bg-[#E2D5BE]">
            <div
              class="h-full rounded-full bg-[#3B7A57] transition-all"
              style="width: {Math.round(f.dukungan)}%"
            ></div>
          </div>
        </div>
      {/each}
    </div>
  </div>

  <!-- Ringkasan 4 Blok -->
  <div class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-4 shadow-sm">
    <div class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
      Kondisi 4 Blok Warga
    </div>
    <div class="mt-2.5 grid grid-cols-2 gap-2">
      {#each run.blokWarga as b}
        <div class="rounded-xl border border-[#E2D5BE] bg-white/80 p-2 text-xs">
          <div class="font-extrabold text-[#2B2623]">{b.namaBlok}</div>
          <div class="mt-1 flex justify-between text-[11px] text-[#5C534B]">
            <span>Puas: <strong class="text-[#2B2623]">{Math.round(b.kepuasan)}</strong></span>
            <span>Aman: <strong class="text-[#2B2623]">{Math.round(b.tingkatKeamanan)}</strong></span>
          </div>
        </div>
      {/each}
    </div>
  </div>

  <!-- Utang Politik & Log Terakhir -->
  <div class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-4 shadow-sm">
    <div class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
      Catatan Penting
    </div>
    <div class="mt-2 space-y-1.5 text-xs">
      <div class="flex justify-between">
        <span class="text-[#6B5F55]">Utang Politik Aktif</span>
        <span class="font-bold {utangAktif.length > 0 ? 'text-[#B45309]' : 'text-[#2E6B47]'}">
          {utangAktif.length} aktif
        </span>
      </div>
      {#if run.ringkasanTerakhir && run.ringkasanTerakhir.perubahan.length > 0}
        <div class="mt-2 border-t border-[#E2D5BE] pt-2">
          <div class="mb-1 text-[11px] font-bold text-[#6B5F55]">
            Log Minggu {run.ringkasanTerakhir.mingguKe}:
          </div>
          {#each run.ringkasanTerakhir.perubahan.slice(0, 3) as p}
            <div class="truncate text-[11px] text-[#4A423B]">• {p.alasan}</div>
          {/each}
        </div>
      {:else}
        <p class="text-[11px] italic text-[#6B5F55]">
          Pilih tindakan di buku laporan untuk melihat perubahan wilayah.
        </p>
      {/if}
    </div>
  </div>
</aside>
