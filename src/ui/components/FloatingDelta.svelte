<script lang="ts">
  import type { FloatingItem } from '../store';

  let { items }: { items: FloatingItem[] } = $props();
</script>

{#if items.length > 0}
  <div class="pointer-events-none fixed left-1/2 top-24 z-50 flex -translate-x-1/2 flex-col items-center gap-1">
    {#each items as item (item.id)}
      <div
        class="animate-float-delta rounded-full border px-3 py-1 text-xs font-extrabold shadow-md {item.positif
          ? 'border-[#3B7A57] bg-[#ECFDF5] text-[#166534]'
          : 'border-[#C84B31] bg-[#FEF2F2] text-[#991B1B]'}"
      >
        {item.label}
      </div>
    {/each}
  </div>
{/if}
