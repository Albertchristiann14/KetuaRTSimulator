<script lang="ts">
  import { BIAYA_OPERASIONAL_BULANAN } from '../../engine';
  import type { Run } from '../../engine';

  let { run }: { run: Run } = $props();

  let totalBiayaBulanan =
    BIAYA_OPERASIONAL_BULANAN.hansip +
    BIAYA_OPERASIONAL_BULANAN.sampah +
    BIAYA_OPERASIONAL_BULANAN.perawatan;
</script>

<div class="space-y-4 p-3 pb-6">
  <!-- Ringkasan Kas RT -->
  <section class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-3.5">
    <div class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
      Buku Kas RT 01
    </div>
    <div class="mt-1 text-2xl font-extrabold {run.kas < 0 ? 'text-[#B91C1C]' : 'text-[#2E6B47]'}">
      Rp{run.kas.toLocaleString('id-ID')}
    </div>
    <div class="mt-2 space-y-1 border-t border-[#E2D5BE] pt-2 text-xs text-[#5C534B]">
      <div class="flex justify-between">
        <span>Biaya Rutin Bulanan (Mgg ke-4)</span>
        <span class="font-bold text-[#B91C1C]">-Rp{totalBiayaBulanan.toLocaleString('id-ID')}</span>
      </div>
      <div class="text-[11px] text-[#6B5F55]">
        • Gaji Hansip Rp{BIAYA_OPERASIONAL_BULANAN.hansip.toLocaleString('id-ID')} • Sampah Rp{BIAYA_OPERASIONAL_BULANAN.sampah.toLocaleString('id-ID')} • Perawatan Rp{BIAYA_OPERASIONAL_BULANAN.perawatan.toLocaleString('id-ID')}
      </div>
    </div>
  </section>

  <!-- Catatan Utang Politik -->
  <section class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-3.5">
    <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
      Catatan Utang Politik ({run.utangPolitik.length})
    </h2>
    {#if run.utangPolitik.length === 0}
      <p class="mt-1.5 text-xs text-[#6B5F55]">
        Bersih! Kamu belum pernah menerima dana pelicin atau suap.
      </p>
    {:else}
      <div class="mt-2 space-y-2">
        {#each run.utangPolitik as u}
          <div class="rounded-xl border border-[#E5C07B] bg-[#FFFBEB] p-2.5 text-xs">
            <div class="flex justify-between font-bold text-[#92400E]">
              <span>{u.pemberi}</span>
              <span class="uppercase">{u.status}</span>
            </div>
            <div class="mt-0.5 text-[11px] text-[#5C534B]">
              Rp{u.nominalKas.toLocaleString('id-ID')} • Jatuh tempo Mgg {u.mingguJatuhTempo}
            </div>
            <div class="mt-0.5 text-[11px] italic text-[#2B2623]">"{u.tuntutan}"</div>
          </div>
        {/each}
      </div>
    {/if}
  </section>

  <!-- Proyek Lingkungan (Minimal / Dummy M1) -->
  <section class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-3.5">
    <div class="flex items-center justify-between">
      <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
        Proyek Lingkungan
      </h2>
      <span class="rounded bg-[#EFE5D1] px-1.5 py-0.5 text-[10px] font-bold text-[#5C534B]">
        Pratinjau M2
      </span>
    </div>
    <p class="mt-1 text-[11px] text-[#6B5F55]">
      Pembangunan proyek penuh dibuka pada Milestone M2. Berikut daftar rencana proyek RT:
    </p>

    <div class="mt-2.5 space-y-2">
      {#each run.proyek as p}
        <div class="rounded-xl border border-[#E2D5BE] bg-white/75 p-2.5 text-xs opacity-80">
          <div class="flex justify-between font-bold text-[#2B2623]">
            <span>{p.nama}</span>
            <span>Rp{(p.biayaKas / 1000).toFixed(0)}rb</span>
          </div>
          <div class="mt-0.5 text-[11px] text-[#6B5F55]">
            {p.efekPasif} • Estimasi {p.durasiMinggu} minggu
          </div>
        </div>
      {/each}
    </div>
  </section>
</div>
