<script lang="ts">
  import { BIAYA_OPERASIONAL_BULANAN } from '../../engine';
  import type { Run } from '../../engine';
  import { gameStore } from '../store';

  let { run }: { run: Run } = $props();

  type FilterKat = 'semua' | 'keamanan' | 'lingkungan' | 'sosial' | 'infrastruktur';
  let filterKat: FilterKat = $state('semua');

  const totalBiayaBulanan =
    BIAYA_OPERASIONAL_BULANAN.hansip +
    BIAYA_OPERASIONAL_BULANAN.sampah +
    BIAYA_OPERASIONAL_BULANAN.perawatan;

  let proyekBerjalan = $derived(run.proyek.filter((p) => p.status === 'berjalan'));
  let proyekSelesai = $derived(run.proyek.filter((p) => p.status === 'selesai'));
  let proyekTampil = $derived(
    run.proyek.filter((p) => filterKat === 'semua' || p.kategori === filterKat)
  );
  let bebasKorupsi = $derived(run.utangPolitik.length === 0 && run.jumlahPenggelapan === 0);
</script>

<div class="space-y-4 p-3 pb-6">
  <!-- Ringkasan Kas RT -->
  <section class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-3.5">
    <div class="flex items-center justify-between">
      <div class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
        Buku Kas RT 01
      </div>
      {#if bebasKorupsi}
        <span class="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#166534]">
          ✓ Integritas Bersih
        </span>
      {:else}
        <span class="rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold text-[#991B1B]">
          ⚠️ Catatan Korupsi/Suap
        </span>
      {/if}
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
        • Hansip Rp{BIAYA_OPERASIONAL_BULANAN.hansip.toLocaleString('id-ID')} • Sampah Rp{BIAYA_OPERASIONAL_BULANAN.sampah.toLocaleString('id-ID')} • Perawatan Rp{BIAYA_OPERASIONAL_BULANAN.perawatan.toLocaleString('id-ID')}
      </div>
    </div>
  </section>

  <!-- Proyek Lingkungan (20 Proyek Paralel M2) -->
  <section class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-3.5">
    <div class="flex items-center justify-between">
      <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
        Proyek Lingkungan ({proyekSelesai.length}/{run.proyek.length})
      </h2>
      <span class="rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-bold text-[#166534]">
        Boleh Paralel ({proyekBerjalan.length} aktif)
      </span>
    </div>

    <!-- Filter Kategori -->
    <div class="mt-2 flex flex-wrap gap-1">
      {#each [
        ['semua', 'Semua'],
        ['keamanan', 'Keamanan'],
        ['lingkungan', 'Lingkungan'],
        ['sosial', 'Sosial'],
        ['infrastruktur', 'Infrastruktur'],
      ] as [id, label]}
        <button
          type="button"
          onclick={() => (filterKat = id as FilterKat)}
          class="rounded-full border px-2.5 py-0.5 text-[11px] font-bold {filterKat === id
            ? 'border-[#C84B31] bg-[#C84B31] text-white'
            : 'border-[#D9CBB3] bg-white text-[#5C534B]'}"
        >
          {label}
        </button>
      {/each}
    </div>

    <div class="mt-2.5 space-y-2">
      {#each proyekTampil as p (p.id)}
        {@const kurangKas = run.kas < p.biayaKas}
        {@const kurangEnergi = run.energi < p.biayaEnergi}
        {@const kurangRW = p.minReputasiRW !== undefined && run.reputasiRW < p.minReputasiRW}
        {@const disabled = p.status !== 'tersedia' || kurangKas || kurangEnergi || kurangRW}
        <div
          class="rounded-xl border p-2.5 text-xs {p.status === 'selesai'
            ? 'border-[#3B7A57]/40 bg-[#ECFDF5]'
            : p.status === 'berjalan'
              ? 'border-[#D97706]/50 bg-[#FFFBEB]'
              : 'border-[#E2D5BE] bg-white/90'}"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="font-extrabold text-[#2B2623]">{p.nama}</div>
              <div class="mt-0.5 text-[11px] text-[#5C534B]">{p.efekPasif}</div>
            </div>
            {#if p.status === 'selesai'}
              <span class="shrink-0 rounded-full bg-[#3B7A57] px-2 py-0.5 text-[10px] font-bold text-white">
                ✓ Selesai
              </span>
            {:else if p.status === 'berjalan'}
              <span class="shrink-0 rounded-full bg-[#D97706] px-2 py-0.5 text-[10px] font-bold text-white">
                🚧 {p.progres}/{p.durasiMinggu} mgg
              </span>
            {:else}
              <button
                type="button"
                {disabled}
                onclick={() => gameStore.mulaiProyek(p.id)}
                class="shrink-0 rounded-lg bg-[#C84B31] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#B03E26] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Bangun
              </button>
            {/if}
          </div>

          {#if p.status === 'berjalan'}
            <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#FDE68A]">
              <div
                class="h-full rounded-full bg-[#D97706]"
                style="width: {Math.round((p.progres / p.durasiMinggu) * 100)}%"
              ></div>
            </div>
          {:else if p.status === 'tersedia'}
            <div class="mt-1.5 flex flex-wrap items-center justify-between text-[10px] font-semibold text-[#6B5F55]">
              <span>💰 Rp{(p.biayaKas / 1000).toFixed(0)}rb • ⚡{p.biayaEnergi} • ⏱️ {p.durasiMinggu} mgg</span>
              {#if p.minReputasiRW}
                <span class={kurangRW ? 'text-[#B91C1C]' : ''}>Syarat RW ≥ {p.minReputasiRW}</span>
              {/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  </section>

  <!-- Opsi Berisiko: Penggelapan / Mark-up Nota Kas (M2) -->
  <section class="rounded-2xl border-2 border-dashed border-[#B91C1C]/60 bg-[#FEF2F2] p-3.5">
    <div class="flex items-center justify-between">
      <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#991B1B]">
        ⚠️ Jalur Gelap: Mark-up Nota Kas
      </h2>
      <span class="text-[10px] font-bold text-[#991B1B]">
        Tercatat: {run.jumlahPenggelapan}x {run.terkenaAudit ? '• TERKENA AUDIT' : ''}
      </span>
    </div>
    <p class="mt-1 text-[11px] text-[#7F1D1D]">
      Tambah kas cepat <strong>+Rp550.000</strong> (1⚡) lewat pembukuan ganda, tetapi memicu risiko <strong>Audit RW</strong> dan menghapus Bonus Integritas pemilihan.
    </p>
    <button
      type="button"
      disabled={run.energi < 1}
      onclick={() => gameStore.gelapkanKas()}
      class="mt-2 w-full rounded-xl bg-[#991B1B] py-2 text-xs font-bold text-white hover:bg-[#7F1D1D] disabled:opacity-45"
    >
      Lakukan Mark-up Nota (+Rp550rb • 1⚡)
    </button>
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
</div>
