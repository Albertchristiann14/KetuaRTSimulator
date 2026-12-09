<script lang="ts">
  import { getBackgroundsContent, tentukanGayaDominan } from '../../engine';
  import type { Run } from '../../engine';

  let { run }: { run: Run } = $props();

  let latarDef = $derived(getBackgroundsContent().find((b) => b.id === run.latarPemain));
  let gayaDominan = $derived(tentukanGayaDominan(run.skorGaya));
</script>

<div class="space-y-4 p-3 pb-6">
  <!-- Profil & Gaya Kepemimpinan -->
  <section class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-3 text-xs">
    <div class="flex items-center justify-between">
      <span class="font-extrabold uppercase tracking-wider text-[#C84B31]">
        Profil Pak RT
      </span>
      <span class="rounded-full bg-[#EFE5D1] px-2 py-0.5 text-[11px] font-bold capitalize text-[#2B2623]">
        Gaya: {gayaDominan}
      </span>
    </div>
    {#if latarDef}
      <div class="mt-1 font-bold text-[#2B2623]">Latar: {latarDef.nama}</div>
      <div class="text-[11px] text-[#5C534B]">{latarDef.perk}</div>
    {/if}
  </section>

  <!-- 3 Faksi Inti -->
  <section class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-3">
    <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
      3 Faksi Warga
    </h2>
    <div class="mt-2.5 space-y-2.5">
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
          <p class="mt-0.5 text-[11px] text-[#6B5F55]">{f.agendaUtama}</p>
        </div>
      {/each}
    </div>
  </section>

  <!-- 4 Blok Warga (Lapis 1) -->
  <section class="rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE] p-3">
    <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
      Kondisi Per Blok ({run.blokWarga.reduce((a, b) => a + b.jumlahKK, 0)} KK)
    </h2>
    <div class="mt-2 grid grid-cols-2 gap-2">
      {#each run.blokWarga as b}
        <div class="rounded-xl border border-[#E2D5BE] bg-white/80 p-2.5 text-xs">
          <div class="font-extrabold text-[#2B2623]">{b.namaBlok}</div>
          <div class="text-[11px] text-[#6B5F55]">{b.jumlahKK} KK</div>
          <div class="mt-1.5 space-y-0.5 text-[11px]">
            <div class="flex justify-between">
              <span>Kepuasan</span>
              <span class="font-bold">{Math.round(b.kepuasan)}</span>
            </div>
            <div class="flex justify-between">
              <span>Aman / Bersih</span>
              <span class="font-bold">{Math.round(b.tingkatKeamanan)} / {Math.round(b.tingkatKebersihan)}</span>
            </div>
            <div class="flex justify-between">
              <span>Taat Iuran</span>
              <span class="font-bold">{Math.round(b.kepatuhanIuran)}%</span>
            </div>
          </div>
        </div>
      {/each}
    </div>
  </section>

  <!-- 10 Tokoh Kunci (Lapis 2) -->
  <section class="space-y-2">
    <h2 class="px-1 text-xs font-extrabold uppercase tracking-wider text-[#C84B31]">
      10 Tokoh Kunci
    </h2>
    {#each run.tokohKunci as t}
      <div
        class="rounded-xl border p-2.5 text-xs {t.isLawanPolitik
          ? 'border-[#C84B31] bg-[#FFF5F2]'
          : 'border-[#D9CBB3] bg-[#FAF6EE]'}"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="text-xl">{t.avatar}</span>
            <div>
              <div class="font-extrabold text-[#2B2623]">
                {t.nama}
                {#if t.isLawanPolitik}
                  <span class="ml-1 rounded bg-[#C84B31] px-1.5 py-0.5 text-[10px] text-white">
                    Lawan Politik
                  </span>
                {/if}
              </div>
              <div class="text-[11px] text-[#6B5F55]">{t.arketipe} • {t.peranSosial}</div>
            </div>
          </div>
          <div class="text-right text-[11px]">
            <div class="font-bold text-[#2B2623]">Loyal: {Math.round(t.loyalitas)}</div>
            <div class="text-[#6B5F55]">Mood: {Math.round(t.mood)}</div>
          </div>
        </div>

        <div class="mt-1.5 flex flex-wrap gap-1">
          {#each t.traits as tr}
            <span class="rounded bg-[#EFE5D1] px-1.5 py-0.5 text-[10px] font-semibold text-[#5C534B]">
              {tr.replace('_', ' ')}
            </span>
          {/each}
          {#if t.memori.length > 0}
            <span class="rounded bg-[#E0F2FE] px-1.5 py-0.5 text-[10px] font-semibold text-[#0369A1]">
              {t.memori.length} memori
            </span>
          {/if}
        </div>
      </div>
    {/each}
  </section>
</div>
