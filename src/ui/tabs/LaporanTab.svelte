<script lang="ts">
  import { getCalendarByMonth, getCasesContent } from '../../engine';
  import type { Run } from '../../engine';
  import { gameStore } from '../store';

  let { run }: { run: Run } = $props();

  const casesPool = getCasesContent();
  let infoBulan = $derived(getCalendarByMonth(run.bulan));
  let tagihanAktif = $derived(
    run.utangPolitik.filter((u) => run.tagihanSuapMenunggu.includes(u.id) && u.status === 'aktif')
  );

  const labelKategori: Record<string, string> = {
    sosial: 'Sosial',
    keamanan: 'Keamanan',
    lingkungan: 'Lingkungan',
    administrasi: 'Administrasi',
    kesehatan: 'Kesehatan',
    budaya_agama: 'Budaya & Agama',
  };
</script>

<div class="space-y-3 p-3 pb-6">
  <!-- Tutorial interaktif singkat Minggu 1 -->
  {#if run.mingguKe === 1}
    <div class="rounded-xl border-2 border-dashed border-[#3B7A57] bg-[#ECFDF5] p-3 text-xs text-[#166534]">
      <div class="font-extrabold">👋 Hari Pertama Pak RT!</div>
      <p class="mt-0.5 leading-relaxed">
        Selesaikan laporan ringan di bawah, lalu cek badge merah di tab <strong>Grup WA</strong> sebelum menekan <strong>Akhiri Minggu</strong>.
      </p>
    </div>
  {/if}

  <!-- Tagihan Utang Politik Jatuh Tempo -->
  {#each tagihanAktif as utang}
    <div class="rounded-xl border-2 border-[#C84B31] bg-[#FEF2F2] p-3 shadow-sm">
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-extrabold uppercase tracking-wider text-[#991B1B]">
          ⚠️ Tagihan Utang Politik
        </span>
        <span class="text-[11px] font-bold text-[#991B1B]">{utang.pemberi}</span>
      </div>
      <p class="mt-1 text-xs font-medium text-[#2B2623]">
        Tuntutan: "{utang.tuntutan}" (imbalan dulu Rp{utang.nominalKas.toLocaleString('id-ID')}).
      </p>
      <div class="mt-2.5 flex gap-2">
        <button
          type="button"
          onclick={() => gameStore.tanganiTagihanSuap(utang.id, true)}
          class="flex-1 rounded-lg bg-[#C84B31] py-1.5 text-xs font-bold text-white hover:bg-[#B03E26]"
        >
          Penuhi Tuntutan
        </button>
        <button
          type="button"
          onclick={() => gameStore.tanganiTagihanSuap(utang.id, false)}
          class="flex-1 rounded-lg border border-[#2B2623] bg-white py-1.5 text-xs font-bold text-[#2B2623] hover:bg-[#F3EBD9]"
        >
          Tolak Tegas
        </button>
      </div>
    </div>
  {/each}

  <!-- Status Agenda Bulanan -->
  <div class="flex items-center justify-between rounded-xl border border-[#D9CBB3] bg-[#F4EAD5]/80 px-3 py-2 text-xs">
    <div>
      <span class="font-bold text-[#2B2623]">📅 Agenda Bln {run.bulan}:</span>
      <span class="ml-1 text-[#5C534B]">{infoBulan.agendaRutin}</span>
    </div>
    <span class="rounded bg-[#FAF6EE] px-1.5 py-0.5 text-[11px] font-semibold text-[#6B5F55]">
      Mgg {run.minggu}/4
    </span>
  </div>

  <!-- Daftar Kasus Minggu Ini -->
  <div class="space-y-3">
    {#each run.kasusAktif as ka (ka.kasusId)}
      {@const def = casesPool.find((c) => c.id === ka.kasusId)}
      {@const tokoh = run.tokohKunci.find((t) => t.id === ka.tokohUtamaId)}
      {@const blok = run.blokWarga.find((b) => b.id === ka.blokTargetId)}
      {#if def}
        <article class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-3.5 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="rounded-full bg-[#EFE5D1] px-2 py-0.5 text-[11px] font-bold text-[#5C534B]">
              {labelKategori[def.kategori] ?? def.kategori}
            </span>
            <span class="text-[11px] font-semibold text-[#6B5F55]">
              {blok?.namaBlok ?? 'Lingkungan'} • Keparahan {def.keparahan}/5
            </span>
          </div>

          <h3 class="mt-1.5 text-base font-extrabold leading-snug text-[#2B2623]">
            {def.judul}
          </h3>
          <p class="mt-1 text-xs leading-relaxed text-[#4A423B]">{def.deskripsi}</p>

          {#if tokoh}
            <div class="mt-2 flex items-center gap-1.5 text-[11px] text-[#6B5F55]">
              <span>{tokoh.avatar}</span>
              <span>Pelapor/Terkait: <strong class="text-[#2B2623]">{tokoh.nama}</strong> ({tokoh.arketipe})</span>
            </div>
          {/if}

          {#if ka.status === 'menunggu'}
            <div class="mt-3 space-y-1.5">
              {#each def.opsi as opsi}
                {@const kurangEnergi = run.energi < opsi.biayaEnergi}
                {@const kurangKas = opsi.biayaKas > 0 && run.kas < opsi.biayaKas}
                {@const disabled = kurangEnergi || kurangKas}
                <button
                  type="button"
                  {disabled}
                  onclick={() => gameStore.pilihOpsiKasus(def.id, opsi.id)}
                  class="w-full rounded-xl border px-3 py-2 text-left transition active:scale-[0.99] {disabled
                    ? 'cursor-not-allowed border-[#E2D5BE] bg-[#F1ECE1] opacity-55'
                    : opsi.adalahSuap
                      ? 'border-[#D97706] bg-[#FFFBEB] hover:bg-[#FEF3C7]'
                      : 'border-[#C9B99F] bg-white hover:border-[#C84B31] hover:bg-[#FFF9F5]'}"
                >
                  <div class="flex items-start justify-between gap-2">
                    <span class="text-xs font-bold text-[#2B2623]">
                      {opsi.adalahSuap ? '💰 ' : ''}{opsi.label}
                    </span>
                    <span class="shrink-0 text-[11px] font-bold text-[#6B5F55]">
                      {opsi.biayaEnergi > 0 ? `⚡${opsi.biayaEnergi}` : 'Gratis'}
                      {opsi.biayaKas > 0 ? ` • Rp${(opsi.biayaKas / 1000).toFixed(0)}rb` : ''}
                    </span>
                  </div>
                  {#if opsi.deskripsi}
                    <div class="mt-0.5 text-[11px] text-[#6B5F55]">{opsi.deskripsi}</div>
                  {/if}
                </button>
              {/each}
            </div>
          {:else}
            {@const opsiDipilih = def.opsi.find((o) => o.id === ka.opsiDipilihId)}
            <div class="mt-3 rounded-xl border border-[#3B7A57]/40 bg-[#ECFDF5] px-3 py-2 text-xs text-[#166534]">
              ✓ {ka.status === 'ditunda' ? 'Ditunda' : 'Ditangani'}:
              <strong>{opsiDipilih?.label ?? ka.opsiDipilihId}</strong>
            </div>
          {/if}
        </article>
      {/if}
    {/each}
  </div>

  <!-- Tombol Akhiri Minggu -->
  <div class="pt-1">
    <button
      type="button"
      onclick={() => gameStore.akhiriMinggu()}
      class="w-full rounded-2xl bg-[#C84B31] py-3.5 text-sm font-extrabold tracking-wide text-white shadow-md transition hover:bg-[#B03E26] active:scale-[0.99]"
    >
      {run.mingguKe === 48 ? '🗳️ Masuk Pemilihan Ulang (Minggu 48)' : `Akhiri Minggu ${run.mingguKe} →`}
    </button>
  </div>
</div>
