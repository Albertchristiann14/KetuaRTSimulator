<script lang="ts">
  import { onMount } from 'svelte';
  import { getCalendarByMonth } from '../../engine';
  import type { Run } from '../../engine';

  let {
    run,
    onSelectBlock,
    onOpenLaporan,
  }: {
    run: Run;
    onSelectBlock?: (blokId: string) => void;
    onOpenLaporan?: () => void;
  } = $props();

  let canvasEl: HTMLCanvasElement | undefined = $state();
  let camX = $state(0);
  let camY = $state(40);
  let zoom = $state(1.05);
  let isDragging = $state(false);
  let lastPointer = { x: 0, y: 0 };
  let dragDistance = 0;

  let infoBulan = $derived(getCalendarByMonth(run.bulan));

  const TILE_W = 68;
  const TILE_H = 34;
  const GRID = 16;

  // Proyeksi grid (gx, gy) -> koordinat layar relatif pusat kamera
  function iso(gx: number, gy: number): { x: number; y: number } {
    return {
      x: (gx - gy) * (TILE_W / 2),
      y: (gx + gy) * (TILE_H / 2),
    };
  }

  function drawIsoTile(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    w: number,
    h: number,
    fill: string,
    stroke = 'rgba(43, 38, 35, 0.14)'
  ) {
    const p0 = iso(gx, gy);
    const p1 = iso(gx + w, gy);
    const p2 = iso(gx + w, gy + h);
    const p3 = iso(gx, gy + h);

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawIsoBox(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    w: number,
    d: number,
    heightPx: number,
    topColor: string,
    leftColor: string,
    rightColor: string,
    outline = '#2B2623'
  ) {
    const b0 = iso(gx, gy);
    const b1 = iso(gx + w, gy);
    const b2 = iso(gx + w, gy + d);
    const b3 = iso(gx, gy + d);

    // Sisi kiri (menghadap kiri-bawah: b3 -> b2)
    ctx.beginPath();
    ctx.moveTo(b3.x, b3.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(b2.x, b2.y - heightPx);
    ctx.lineTo(b3.x, b3.y - heightPx);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Sisi kanan (menghadap kanan-bawah: b1 -> b2)
    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(b2.x, b2.y - heightPx);
    ctx.lineTo(b1.x, b1.y - heightPx);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
    ctx.stroke();

    // Atap datar
    ctx.beginPath();
    ctx.moveTo(b0.x, b0.y - heightPx);
    ctx.lineTo(b1.x, b1.y - heightPx);
    ctx.lineTo(b2.x, b2.y - heightPx);
    ctx.lineTo(b3.x, b3.y - heightPx);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();
    ctx.stroke();
  }

  function drawHouse(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    w: number,
    d: number,
    wallH: number,
    roofH: number,
    wallLeft: string,
    wallRight: string,
    roofColor: string,
    roofDark: string,
    floors = 1
  ) {
    // Badan bangunan
    drawIsoBox(ctx, gx, gy, w, d, wallH, wallLeft, wallLeft, wallRight);

    // Jendela sederhana di sisi kanan & kiri
    ctx.fillStyle = '#FFE8A3';
    ctx.strokeStyle = '#2B2623';
    ctx.lineWidth = 0.8;
    for (let f = 0; f < floors; f++) {
      const baseOffset = 8 + f * (wallH / floors);
      const winPos = iso(gx + w * 0.55, gy + d);
      ctx.fillRect(winPos.x - 4, winPos.y - baseOffset - 7, 7, 7);
      ctx.strokeRect(winPos.x - 4, winPos.y - baseOffset - 7, 7, 7);

      const winR = iso(gx + w, gy + d * 0.5);
      ctx.fillRect(winR.x - 3, winR.y - baseOffset - 7, 7, 7);
      ctx.strokeRect(winR.x - 3, winR.y - baseOffset - 7, 7, 7);
    }

    // Atap limas / prisma
    const r0 = iso(gx, gy);
    const r1 = iso(gx + w, gy);
    const r2 = iso(gx + w, gy + d);
    const r3 = iso(gx, gy + d);
    const apex = iso(gx + w / 2, gy + d / 2);
    const apexY = apex.y - wallH - roofH;

    // Bidang atap depan-kiri
    ctx.beginPath();
    ctx.moveTo(r3.x, r3.y - wallH);
    ctx.lineTo(r2.x, r2.y - wallH);
    ctx.lineTo(apex.x, apexY);
    ctx.closePath();
    ctx.fillStyle = roofColor;
    ctx.fill();
    ctx.strokeStyle = '#2B2623';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Bidang atap depan-kanan
    ctx.beginPath();
    ctx.moveTo(r1.x, r1.y - wallH);
    ctx.lineTo(r2.x, r2.y - wallH);
    ctx.lineTo(apex.x, apexY);
    ctx.closePath();
    ctx.fillStyle = roofDark;
    ctx.fill();
    ctx.stroke();

    // Bidang atap belakang-kiri
    ctx.beginPath();
    ctx.moveTo(r0.x, r0.y - wallH);
    ctx.lineTo(r3.x, r3.y - wallH);
    ctx.lineTo(apex.x, apexY);
    ctx.closePath();
    ctx.fillStyle = roofColor;
    ctx.fill();
    ctx.stroke();

    // Bidang atap belakang-kanan
    ctx.beginPath();
    ctx.moveTo(r0.x, r0.y - wallH);
    ctx.lineTo(r1.x, r1.y - wallH);
    ctx.lineTo(apex.x, apexY);
    ctx.closePath();
    ctx.fillStyle = roofDark;
    ctx.fill();
    ctx.stroke();
  }

  function drawTree(ctx: CanvasRenderingContext2D, gx: number, gy: number, scale = 1) {
    const p = iso(gx, gy);
    // Bayangan
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, 9 * scale, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fill();

    // Batang
    ctx.fillStyle = '#7C5338';
    ctx.fillRect(p.x - 2 * scale, p.y - 12 * scale, 4 * scale, 12 * scale);

    // Tajuk daun
    ctx.beginPath();
    ctx.arc(p.x, p.y - 16 * scale, 10 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#4B9B5E';
    ctx.fill();
    ctx.strokeStyle = '#2B2623';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.x - 3 * scale, p.y - 19 * scale, 6 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#68B978';
    ctx.fill();
  }

  function drawPillLabel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    bg: string,
    fg = '#FFFFFF'
  ) {
    ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 16;
    const h = 20;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 10);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }

  // Posisi 4 blok di grid isometrik
  const BLOCK_ANCHORS: Record<string, { gx: number; gy: number; color: string; short: string }> = {
    blok_depan: { gx: 3.5, gy: 3.5, color: '#2E6B47', short: 'BLOK DEPAN' },
    gang_dalam: { gx: 3.5, gy: 11.5, color: '#D97706', short: 'GANG DALAM' },
    area_kos: { gx: 11.5, gy: 3.5, color: '#C84B31', short: 'AREA KOS' },
    ujung_taman: { gx: 11.5, gy: 11.5, color: '#2563EB', short: 'UJUNG TAMAN' },
  };

  let hitZones: { blokId: string; sx: number; sy: number; r: number }[] = [];

  onMount(() => {
    let rafId = 0;
    const startTime = performance.now();

    const render = (now: number) => {
      const canvas = canvasEl;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const t = (now - startTime) / 1000;
      const isRain = infoBulan.musim === 'hujan';

      // Langit / Latar belakang
      ctx.save();
      ctx.scale(dpr, dpr);
      const skyGrad = ctx.createLinearGradient(0, 0, 0, rect.height);
      if (isRain) {
        skyGrad.addColorStop(0, '#8FA8B8');
        skyGrad.addColorStop(1, '#B8C9D1');
      } else {
        skyGrad.addColorStop(0, '#96C5DB');
        skyGrad.addColorStop(1, '#CBE3EC');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, rect.width, rect.height);

      // Awan lembut
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      const cloudOffset = (t * 8) % (rect.width + 160);
      ctx.beginPath();
      ctx.ellipse(cloudOffset - 80, 65, 42, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cloudOffset - 60, 58, 28, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Transformasi kamera ke pusat peta
      const originX = rect.width / 2 + camX;
      const originY = rect.height / 2 - 190 * zoom + camY;
      ctx.translate(originX, originY);
      ctx.scale(zoom, zoom);

      // 1. Gambar dasar tanah & sungai (grid 16x16)
      for (let gx = 0; gx < GRID; gx++) {
        for (let gy = 0; gy < GRID; gy++) {
          const isMainRoadX = gx === 7 || gx === 8;
          const isMainRoadY = gy === 7 || gy === 8;
          const isCanal = gx >= 14;

          if (isCanal) {
            drawIsoTile(ctx, gx, gy, 1, 1, '#4FA3C7', 'rgba(255,255,255,0.12)');
          } else if (isMainRoadX || isMainRoadY) {
            drawIsoTile(ctx, gx, gy, 1, 1, '#373A40', '#2B2D33');
          } else if (gx >= 9 && gx <= 13 && gy >= 9 && gy <= 13) {
            // Area Taman Hijau
            drawIsoTile(ctx, gx, gy, 1, 1, '#84C977');
          } else {
            // Rumput & paving lingkungan
            const checker = (gx + gy) % 2 === 0;
            drawIsoTile(ctx, gx, gy, 1, 1, checker ? '#98D17E' : '#90CA76');
          }
        }
      }

      // Garis marka jalan putih putus-putus
      ctx.strokeStyle = '#F3F4F6';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 7]);
      let rStart = iso(8, 0);
      let rEnd = iso(8, 15.8);
      ctx.beginPath();
      ctx.moveTo(rStart.x, rStart.y);
      ctx.lineTo(rEnd.x, rEnd.y);
      ctx.stroke();

      rStart = iso(0, 8);
      rEnd = iso(13.8, 8);
      ctx.beginPath();
      ctx.moveTo(rStart.x, rStart.y);
      ctx.lineTo(rEnd.x, rEnd.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Jembatan kecil di atas kali (ujung jalan horizontal)
      drawIsoBox(ctx, 13.8, 7.1, 2.1, 1.8, 5, '#D6C7AE', '#A8977D', '#8C7B63');

      // 2. Bangunan di masing-masing 4 Blok (urutan painter's algorithm gx + gy)
      // --- BLOK DEPAN (Perumahan rapi: gx 1..6, gy 1..6) ---
      drawHouse(ctx, 1.2, 1.2, 2.2, 1.8, 22, 14, '#F5EFE2', '#E2D6BE', '#C84B31', '#9E3822');
      drawHouse(ctx, 4.0, 1.2, 2.0, 1.8, 20, 13, '#FFF8EA', '#E6DBC3', '#3B7A57', '#2B5B40');
      drawHouse(ctx, 1.2, 4.0, 2.2, 1.8, 22, 14, '#F5EFE2', '#E2D6BE', '#C84B31', '#9E3822');
      drawTree(ctx, 5.5, 4.8, 1.0);
      drawTree(ctx, 3.6, 3.0, 0.85);

      // --- AREA KOS (Kos-kosan bertingkat: gx 9..13, gy 1..6) ---
      // Gedung Kos 2 lantai bergaya cutaway/balkon cerah
      drawHouse(ctx, 9.6, 1.4, 3.0, 2.4, 42, 12, '#FAF3E3', '#E4D8BE', '#C84B31', '#9A3621', 2);
      drawHouse(ctx, 9.8, 4.4, 2.4, 1.8, 26, 12, '#F3EBD9', '#DDD0B6', '#D97706', '#B45309', 1);
      drawTree(ctx, 13.2, 2.0, 0.9);
      drawTree(ctx, 13.0, 5.5, 0.95);

      // --- GANG DALAM (Rumah kampung & Warung: gx 1..6, gy 9..13) ---
      drawHouse(ctx, 1.3, 9.5, 2.0, 1.7, 19, 12, '#EDE0C8', '#D8C7A8', '#B45309', '#92400E');
      drawHouse(ctx, 4.0, 9.5, 1.8, 1.7, 20, 12, '#F7EFE0', '#DFD2BA', '#C84B31', '#9E3822');
      // Warung kelontong dengan tenda merah-putih
      drawIsoBox(ctx, 1.5, 12.0, 2.0, 1.5, 18, '#FAF6EE', '#E5D9C3', '#D1C2A6');
      drawIsoBox(ctx, 1.4, 13.4, 2.1, 0.5, 8, '#DC2626', '#B91C1C', '#991B1B');
      drawTree(ctx, 5.5, 12.5, 1.0);

      // --- UJUNG TAMAN (Pos Ronda, Lapangan, & Balai Warga: gx 9..13, gy 9..13) ---
      // Lapangan kecil hijau bergaris putih
      drawIsoTile(ctx, 9.6, 9.5, 2.4, 1.8, '#4D9E65', '#FFFFFF');
      // Pos Ronda
      drawHouse(ctx, 12.2, 9.6, 1.3, 1.3, 16, 10, '#FAF6EE', '#E2D5BE', '#C84B31', '#9E3822');
      // Balai Warga / Mushola kecil
      drawHouse(ctx, 9.8, 12.0, 2.4, 1.8, 24, 14, '#FFFFFF', '#E5E7EB', '#3B7A57', '#26593D');
      drawTree(ctx, 13.0, 12.6, 1.05);

      // Gapura Merah Putih di Perempatan
      drawIsoBox(ctx, 6.7, 6.7, 0.35, 0.35, 28, '#FFFFFF', '#DC2626', '#B91C1C');
      drawIsoBox(ctx, 8.95, 6.7, 0.35, 0.35, 28, '#FFFFFF', '#DC2626', '#B91C1C');

      // 3. Animasi kendaraan & warga berjalan di jalan raya
      const carProgress = (t * 1.4) % 14;
      const carPos = iso(7.5, carProgress);
      ctx.fillStyle = '#C84B31';
      ctx.strokeStyle = '#2B2623';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(carPos.x - 7, carPos.y - 8, 14, 8, 3);
      ctx.fill();
      ctx.stroke();

      const motoProgress = 14 - ((t * 1.8) % 14);
      const motoPos = iso(motoProgress, 7.5);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(motoPos.x, motoPos.y - 4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 4. Label Blok & Pin Kasus Aktif (!)
      const nextHitZones: { blokId: string; sx: number; sy: number; r: number }[] = [];
      for (const blok of run.blokWarga) {
        const anchor = BLOCK_ANCHORS[blok.id];
        if (!anchor) continue;
        const p = iso(anchor.gx, anchor.gy);
        const labelY = p.y - 36;
        drawPillLabel(ctx, p.x, labelY, anchor.short, anchor.color);

        // Simpan posisi layar untuk deteksi klik
        nextHitZones.push({
          blokId: blok.id,
          sx: originX + p.x * zoom,
          sy: originY + labelY * zoom,
          r: 42 * zoom,
        });

        // Cek apakah ada kasus menunggu di blok ini
        const adaKasus = run.kasusAktif.some(
          (k) => k.blokTargetId === blok.id && k.status === 'menunggu'
        );
        if (adaKasus) {
          const bounce = Math.sin(t * 5) * 3;
          const pinY = labelY - 22 + bounce;
          ctx.beginPath();
          ctx.arc(p.x, pinY, 10, 0, Math.PI * 2);
          ctx.fillStyle = '#EF4444';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 12px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', p.x, pinY + 0.5);
        }
      }
      hitZones = nextHitZones;

      ctx.restore();

      // 5. Partikel hujan ringan jika musim hujan
      if (isRain) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 45; i++) {
          const rx = ((i * 97 + t * 140) % rect.width);
          const ry = ((i * 53 + t * 320) % rect.height);
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + 12);
          ctx.stroke();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  });

  function handlePointerDown(e: PointerEvent) {
    isDragging = true;
    dragDistance = 0;
    lastPointer = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: PointerEvent) {
    if (!isDragging) return;
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    dragDistance += Math.abs(dx) + Math.abs(dy);
    camX = Math.max(-320, Math.min(320, camX + dx));
    camY = Math.max(-240, Math.min(240, camY + dy));
    lastPointer = { x: e.clientX, y: e.clientY };
  }

  function handlePointerUp(e: PointerEvent) {
    if (!isDragging) return;
    isDragging = false;
    if (dragDistance < 8 && canvasEl) {
      const rect = canvasEl.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (const hz of hitZones) {
        const dist = Math.hypot(px - hz.sx, py - hz.sy);
        if (dist <= hz.r) {
          const hasCase = run.kasusAktif.some(
            (k) => k.blokTargetId === hz.blokId && k.status === 'menunggu'
          );
          if (hasCase && onOpenLaporan) {
            onOpenLaporan();
          } else if (onSelectBlock) {
            onSelectBlock(hz.blokId);
          }
          break;
        }
      }
    }
  }

  function handleWheel(e: WheelEvent) {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    zoom = Math.max(0.7, Math.min(1.75, Number((zoom + delta).toFixed(2))));
  }
</script>

<div class="relative h-full w-full select-none overflow-hidden">
  <canvas
    bind:this={canvasEl}
    onpointerdown={handlePointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onwheel={handleWheel}
    class="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
  ></canvas>

  <!-- Kontrol Zoom Peta di pojok kanan bawah/kiri -->
  <div class="absolute bottom-24 left-3 z-20 flex flex-col gap-1.5 lg:bottom-6">
    <button
      type="button"
      onclick={() => (zoom = Math.min(1.75, Number((zoom + 0.15).toFixed(2))))}
      class="flex h-8 w-8 items-center justify-center rounded-full border border-[#C9B99F] bg-[#FAF6EE]/95 text-sm font-extrabold text-[#2B2623] shadow hover:bg-white"
      aria-label="Perbesar Peta"
    >
      +
    </button>
    <button
      type="button"
      onclick={() => (zoom = Math.max(0.7, Number((zoom - 0.15).toFixed(2))))}
      class="flex h-8 w-8 items-center justify-center rounded-full border border-[#C9B99F] bg-[#FAF6EE]/95 text-sm font-extrabold text-[#2B2623] shadow hover:bg-white"
      aria-label="Perkecil Peta"
    >
      −
    </button>
    <button
      type="button"
      onclick={() => {
        camX = 0;
        camY = 40;
        zoom = 1.05;
      }}
      class="flex h-8 w-8 items-center justify-center rounded-full border border-[#C9B99F] bg-[#FAF6EE]/95 text-xs font-bold text-[#2B2623] shadow hover:bg-white"
      title="Reset Kamera"
      aria-label="Reset Kamera"
    >
      ⌖
    </button>
  </div>
</div>
