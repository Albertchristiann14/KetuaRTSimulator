<script lang="ts">
  import { onMount } from 'svelte';
  import { getCalendarByMonth, getCasesContent } from '../../engine';
  import type { Run } from '../../engine';

  export type WaktuSuasana = 'siang' | 'sore' | 'malam';

  let {
    run,
    suasana = 'siang',
    onSelectBlock,
    onOpenLaporan,
  }: {
    run: Run;
    suasana?: WaktuSuasana;
    onSelectBlock?: (blokId: string) => void;
    onOpenLaporan?: () => void;
  } = $props();

  let canvasEl: HTMLCanvasElement | undefined = $state();
  let camX = $state(0);
  let camY = $state(25);
  let zoom = $state(1.0);
  let isDragging = $state(false);
  let lastPointer = { x: 0, y: 0 };
  let dragDistance = 0;

  let infoBulan = $derived(getCalendarByMonth(run.bulan));
  const casesPool = getCasesContent();

  const TILE_W = 68;
  const TILE_H = 34;
  const GRID = 18;

  // Bintang statis untuk langit malam
  const STARS = Array.from({ length: 48 }, (_, i) => ({
    x: ((i * 197 + 31) % 1000) / 1000,
    y: ((i * 89 + 17) % 420) / 1000,
    r: (i % 3) * 0.55 + 0.7,
    phase: i * 0.8,
  }));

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
    stroke: string | null = 'rgba(43, 38, 35, 0.08)'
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
      ctx.lineWidth = 0.8;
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
    outline = 'rgba(43, 38, 35, 0.75)'
  ) {
    const b0 = iso(gx, gy);
    const b1 = iso(gx + w, gy);
    const b2 = iso(gx + w, gy + d);
    const b3 = iso(gx, gy + d);

    // Sisi kiri-depan (b3 -> b2)
    ctx.beginPath();
    ctx.moveTo(b3.x, b3.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(b2.x, b2.y - heightPx);
    ctx.lineTo(b3.x, b3.y - heightPx);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Sisi kanan-depan (b1 -> b2)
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

  /** Gedung apartemen/kavling latar belakang seperti di Papi Kos */
  function drawBackgroundBlock(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    w: number,
    d: number,
    h: number,
    isNight: boolean
  ) {
    drawIsoBox(ctx, gx, gy, w, d, h, '#B6BEC7', '#949EA9', '#7B8591', 'rgba(43,38,35,0.45)');
    // Grid jendela kecil
    const rows = Math.max(2, Math.floor(h / 14));
    const cols = 4;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = isNight && (r * 3 + c * 5 + Math.floor(gx)) % 3 !== 0;
        const p = iso(gx + w, gy + (d * (c + 0.5)) / cols);
        const wy = p.y - 10 - r * 12;
        ctx.fillStyle = lit ? '#FDE047' : '#CBD5E1';
        ctx.fillRect(p.x - 4, wy, 5, 6);
      }
    }
  }

  /** Rumah warga Indonesia dengan atap limas, jendela bercahaya malam, & toren opsional */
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
    isNight: boolean,
    withToren = false
  ) {
    // Bayangan lembut di tanah
    const sh = iso(gx + w + 0.25, gy + d + 0.15);
    const sh0 = iso(gx + 0.2, gy + d + 0.15);
    ctx.beginPath();
    ctx.moveTo(sh0.x, sh0.y);
    ctx.lineTo(sh.x, sh.y);
    ctx.lineTo(sh.x + 8, sh.y - 4);
    ctx.lineTo(sh0.x + 8, sh0.y - 4);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fill();

    drawIsoBox(ctx, gx, gy, w, d, wallH, wallLeft, wallLeft, wallRight);

    // Jendela & pintu
    const winColor = isNight ? '#FDE047' : '#8CC5E3';
    ctx.strokeStyle = 'rgba(43,38,35,0.75)';
    ctx.lineWidth = 0.8;

    // Pintu sisi kiri-depan
    const doorP = iso(gx + w * 0.35, gy + d);
    ctx.fillStyle = '#7C4D32';
    ctx.fillRect(doorP.x - 4, doorP.y - 12, 7, 11);
    ctx.strokeRect(doorP.x - 4, doorP.y - 12, 7, 11);

    // Jendela sisi kiri-depan & kanan-depan
    const w1 = iso(gx + w * 0.72, gy + d);
    ctx.fillStyle = winColor;
    ctx.fillRect(w1.x - 4, w1.y - 14, 7, 7);
    ctx.strokeRect(w1.x - 4, w1.y - 14, 7, 7);

    const w2 = iso(gx + w, gy + d * 0.45);
    ctx.fillRect(w2.x - 3, w2.y - 14, 7, 7);
    ctx.strokeRect(w2.x - 3, w2.y - 14, 7, 7);

    // Atap limas
    const r0 = iso(gx, gy);
    const r1 = iso(gx + w, gy);
    const r2 = iso(gx + w, gy + d);
    const r3 = iso(gx, gy + d);
    const apex = iso(gx + w / 2, gy + d / 2);
    const apexY = apex.y - wallH - roofH;

    const drawFace = (a: { x: number; y: number }, b: { x: number; y: number }, col: string) => {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - wallH);
      ctx.lineTo(b.x, b.y - wallH);
      ctx.lineTo(apex.x, apexY);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = 'rgba(43,38,35,0.75)';
      ctx.lineWidth = 0.95;
      ctx.stroke();
    };

    drawFace(r0, r3, roofColor);
    drawFace(r0, r1, roofDark);
    drawFace(r3, r2, roofColor);
    drawFace(r1, r2, roofDark);

    // Toren air biru khas Indonesia
    if (withToren) {
      const tp = iso(gx + 0.35, gy + 0.35);
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.roundRect(tp.x - 4, tp.y - wallH - 11, 8, 9, 2);
      ctx.fill();
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  }

  /** Gedung Hero 3 Lantai Cutaway (Kos Utama / Balai Warga RT 01 ala Papi Kos) */
  function drawCutawayKosUtama(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    isNight: boolean,
    t: number
  ) {
    const w = 3.2;
    const d = 2.0;
    const floorH = 22;
    const floors = 3;
    const totalH = floorH * floors;

    // Badan gedung utama
    drawIsoBox(ctx, gx, gy, w, d, totalH, '#FAF6EE', '#EFE7D6', '#DDD0BA', '#2B2623');

    // Potongan (cutaway) 3 lantai menghadap kanan-depan (gx + w, gy..gy+d)
    const rightA = iso(gx + w, gy);
    const rightB = iso(gx + w, gy + d);
    const dx = rightB.x - rightA.x;
    const dy = rightB.y - rightA.y;

    for (let f = 0; f < floors; f++) {
      const yBottomOff = f * floorH;
      const yTopOff = (f + 1) * floorH - 3;

      // Interior kamar hangat
      ctx.beginPath();
      ctx.moveTo(rightA.x + dx * 0.08, rightA.y + dy * 0.08 - yBottomOff - 2);
      ctx.lineTo(rightA.x + dx * 0.92, rightA.y + dy * 0.92 - yBottomOff - 2);
      ctx.lineTo(rightA.x + dx * 0.92, rightA.y + dy * 0.92 - yTopOff);
      ctx.lineTo(rightA.x + dx * 0.08, rightA.y + dy * 0.08 - yTopOff);
      ctx.closePath();
      ctx.fillStyle = isNight ? '#FDE68A' : '#FFF7E0';
      ctx.fill();
      ctx.strokeStyle = '#6B5F55';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Sekat 3 kamar & siluet penghuni/perabot di dalam kamar
      for (let room = 0; room < 3; room++) {
        const u0 = 0.08 + room * 0.28;
        const uMid = u0 + 0.14;
        const rx = rightA.x + dx * uMid;
        const ry = rightA.y + dy * uMid - yBottomOff - 6;

        // Kasur/meja mini
        ctx.fillStyle = room % 2 === 0 ? '#D97706' : '#3B7A57';
        ctx.fillRect(rx - 5, ry - 3, 10, 4);

        // Siluet warga kecil bergerak halus
        const bob = Math.sin(t * 2 + f + room) * 1.2;
        ctx.fillStyle = '#2B2623';
        ctx.beginPath();
        ctx.arc(rx + 2, ry - 8 + bob, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = room === 1 ? '#C84B31' : '#2563EB';
        ctx.fillRect(rx, ry - 6 + bob, 4, 5);

        // Tiang pemisah kamar
        if (room > 0) {
          const sx = rightA.x + dx * u0;
          const sy = rightA.y + dy * u0;
          ctx.beginPath();
          ctx.moveTo(sx, sy - yBottomOff - 2);
          ctx.lineTo(sx, sy - yTopOff);
          ctx.strokeStyle = '#9C8C74';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // Balkon & railing tipis
      ctx.beginPath();
      ctx.moveTo(rightA.x + dx * 0.05, rightA.y + dy * 0.05 - yBottomOff - 6);
      ctx.lineTo(rightA.x + dx * 0.95, rightA.y + dy * 0.95 - yBottomOff - 6);
      ctx.strokeStyle = '#4B5563';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Tangga besi zig-zag di dinding kiri-depan (gx..gx+w, gy+d)
    const leftA = iso(gx, gy + d);
    const leftB = iso(gx + w, gy + d);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    for (let f = 0; f < floors; f++) {
      const y0 = f * floorH + 2;
      const y1 = (f + 1) * floorH - 2;
      ctx.beginPath();
      ctx.moveTo(leftA.x + (leftB.x - leftA.x) * 0.2, leftA.y + (leftB.y - leftA.y) * 0.2 - y0);
      ctx.lineTo(leftA.x + (leftB.x - leftA.x) * 0.6, leftA.y + (leftB.y - leftA.y) * 0.6 - y1);
      ctx.stroke();
    }

    // Toren air biru & unit AC di rooftop
    const topP = iso(gx + 0.8, gy + 0.6);
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.roundRect(topP.x - 5, topP.y - totalH - 12, 10, 11, 3);
    ctx.fill();
    ctx.strokeStyle = '#1E3A8A';
    ctx.stroke();

    const acP = iso(gx + 2.2, gy + 1.1);
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(acP.x - 5, acP.y - totalH - 6, 10, 6);
    ctx.strokeStyle = '#6B7280';
    ctx.strokeRect(acP.x - 5, acP.y - totalH - 6, 10, 6);
  }

  /** Lampu Jalan dengan pendar cahaya di malam/sore hari */
  function drawStreetLamp(ctx: CanvasRenderingContext2D, gx: number, gy: number, isNight: boolean, isSunset: boolean) {
    const p = iso(gx, gy);
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - 20);
    ctx.lineTo(p.x + 4, p.y - 22);
    ctx.stroke();

    if (isNight || isSunset) {
      const grad = ctx.createRadialGradient(p.x + 4, p.y - 20, 1, p.x + 4, p.y - 6, isNight ? 28 : 16);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.75)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x + 4, p.y - 8, isNight ? 28 : 16, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isNight || isSunset ? '#FEF08A' : '#E5E7EB';
    ctx.beginPath();
    ctx.arc(p.x + 4, p.y - 22, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTree(ctx: CanvasRenderingContext2D, gx: number, gy: number, scale = 1) {
    const p = iso(gx, gy);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, 9 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fill();

    ctx.fillStyle = '#7C5338';
    ctx.fillRect(p.x - 1.8 * scale, p.y - 11 * scale, 3.6 * scale, 11 * scale);

    ctx.beginPath();
    ctx.arc(p.x, p.y - 16 * scale, 9.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#3F8F54';
    ctx.fill();
    ctx.strokeStyle = 'rgba(43,38,35,0.65)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.x - 2.5 * scale, p.y - 18.5 * scale, 5.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#63B875';
    ctx.fill();
  }

  function drawPillLabel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    bg: string,
    fg = '#FFFFFF',
    borderColor = 'rgba(255,255,255,0.9)'
  ) {
    ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 16;
    const h = 20;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 10);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }

  /** Balon kecil status/keluhan warga di atas gedung seperti di Papi Kos */
  function drawStatusChip(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    bg: string,
    fg = '#2B2623'
  ) {
    ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 14;
    const h = 18;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 6);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = '#2B2623';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }

  const BLOCK_ANCHORS: Record<string, { gx: number; gy: number; color: string; short: string }> = {
    blok_depan: { gx: 4.0, gy: 4.5, color: '#2E6B47', short: 'BLOK DEPAN' },
    gang_dalam: { gx: 4.2, gy: 12.2, color: '#D97706', short: 'GANG DALAM' },
    area_kos: { gx: 11.4, gy: 4.2, color: '#C84B31', short: 'AREA KOS UTAMA' },
    ujung_taman: { gx: 11.8, gy: 12.0, color: '#2563EB', short: 'UJUNG TAMAN' },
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
      const isNight = suasana === 'malam';
      const isSunset = suasana === 'sore';

      // 1. Langit (Siang / Sore / Malam berbintang + Bulan Sabit seperti Papi Kos)
      ctx.save();
      ctx.scale(dpr, dpr);
      const skyGrad = ctx.createLinearGradient(0, 0, 0, rect.height);
      if (isNight) {
        skyGrad.addColorStop(0, '#0F1B33');
        skyGrad.addColorStop(0.55, '#1D2F52');
        skyGrad.addColorStop(1, '#2B4263');
      } else if (isSunset) {
        skyGrad.addColorStop(0, '#4A6FA5');
        skyGrad.addColorStop(0.5, '#E39A72');
        skyGrad.addColorStop(1, '#F6C68E');
      } else {
        skyGrad.addColorStop(0, isRain ? '#7F9EB2' : '#85BDDA');
        skyGrad.addColorStop(1, isRain ? '#B3C7D1' : '#C8E4EF');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, rect.width, rect.height);

      if (isNight) {
        // Bintang berkelip
        for (const s of STARS) {
          const alpha = 0.4 + 0.55 * Math.sin(t * 1.8 + s.phase);
          ctx.fillStyle = `rgba(255, 250, 220, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(s.x * rect.width, s.y * rect.height, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Bulan sabit hangat
        const mx = rect.width * 0.36;
        const my = 92;
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(mx, my, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#152542';
        ctx.beginPath();
        ctx.arc(mx + 6, my - 4, 15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Awan putih lembut
        ctx.fillStyle = isSunset ? 'rgba(255, 228, 196, 0.7)' : 'rgba(255,255,255,0.75)';
        const c1 = ((t * 7) % (rect.width + 200)) - 100;
        ctx.beginPath();
        ctx.ellipse(c1, 84, 46, 15, 0, 0, Math.PI * 2);
        ctx.ellipse(c1 + 22, 78, 28, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Transformasi kamera
      const originX = rect.width / 2 + camX;
      const originY = rect.height / 2 - 225 * zoom + camY;
      ctx.translate(originX, originY);
      ctx.scale(zoom, zoom);

      // 2. Grid Tanah, Trotoar, Jalan Aspal, & Tepi Kali
      for (let gx = 0; gx < GRID; gx++) {
        for (let gy = 0; gy < GRID; gy++) {
          const isRoadX = gx === 8 || gx === 9;
          const isRoadY = gy === 8 || gy === 9;
          const isSidewalk =
            !isRoadX &&
            !isRoadY &&
            (gx === 7 || gx === 10 || gy === 7 || gy === 10) &&
            gx < 15;
          const isCanal = gx >= 15;

          if (isCanal) {
            const wave = Math.sin(t * 2 + gy * 0.9) > 0 ? '#57ACC9' : '#4E9FBE';
            drawIsoTile(ctx, gx, gy, 1, 1, wave, 'rgba(255,255,255,0.12)');
          } else if (isRoadX || isRoadY) {
            drawIsoTile(ctx, gx, gy, 1, 1, '#2D3138', '#25282E');
          } else if (isSidewalk) {
            drawIsoTile(ctx, gx, gy, 1, 1, '#D8D3C8', 'rgba(43,38,35,0.12)');
          } else if (gx >= 11 && gx <= 14 && gy >= 11 && gy <= 14) {
            drawIsoTile(ctx, gx, gy, 1, 1, '#7EC86F');
          } else {
            const checker = (gx + gy) % 2 === 0;
            drawIsoTile(ctx, gx, gy, 1, 1, checker ? '#9BD47B' : '#92CC72');
          }
        }
      }

      // Marka jalan putih putus-putus & zebra cross di Perempatan
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 7]);
      let pA = iso(9, 0.2);
      let pB = iso(9, 17.5);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();

      pA = iso(0.2, 9);
      pB = iso(14.8, 9);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Zebra cross di perempatan
      for (let z = 0; z < 4; z++) {
        drawIsoTile(ctx, 8.15 + z * 0.45, 7.65, 0.24, 0.35, '#F8FAFC', null);
        drawIsoTile(ctx, 7.65, 8.15 + z * 0.45, 0.35, 0.24, '#F8FAFC', null);
      }

      // Jembatan Tepi Kali dengan pagar kuning-putih seperti Papi Kos
      drawIsoBox(ctx, 14.9, 8.1, 2.8, 1.8, 6, '#CBD5E1', '#94A3B8', '#64748B');
      drawIsoBox(ctx, 15.0, 8.05, 2.6, 0.12, 11, '#FACC15', '#EAB308', '#CA8A04');
      drawIsoBox(ctx, 15.0, 9.82, 2.6, 0.12, 11, '#FACC15', '#EAB308', '#CA8A04');

      // 3. Gedung Latar Belakang (Kawasan Tetangga / Segera Hadir M2)
      drawBackgroundBlock(ctx, 0.2, 0.4, 2.0, 1.6, 44, isNight);
      drawBackgroundBlock(ctx, 0.2, 2.5, 2.0, 1.6, 48, isNight);
      drawBackgroundBlock(ctx, 0.2, 4.6, 2.0, 1.6, 40, isNight);

      // 4. BLOK DEPAN (Perumahan rapi: gx 2.8..6.8, gy 1..6.8)
      drawHouse(ctx, 3.0, 1.2, 1.8, 1.6, 20, 13, '#FBF6EB', '#E4D8C1', '#C84B31', '#9E3822', isNight, true);
      drawHouse(ctx, 5.1, 1.2, 1.7, 1.6, 20, 13, '#FFFDF7', '#E8DEC9', '#2E6B47', '#204E33', isNight);
      drawHouse(ctx, 3.0, 3.4, 1.9, 1.6, 21, 13, '#F8F0E0', '#E0D2B8', '#D97706', '#B45309', isNight);
      drawHouse(ctx, 5.2, 3.6, 1.6, 1.6, 19, 12, '#FAF6EE', '#DFD3BC', '#C84B31', '#9E3822', isNight);
      drawTree(ctx, 3.4, 6.2, 0.95);
      drawTree(ctx, 6.2, 6.2, 1.0);

      // 5. AREA KOS UTAMA (Gedung Hero Cutaway 3 Lantai + Kos Samping: gx 10.6..14.6, gy 1..6.8)
      drawCutawayKosUtama(ctx, 10.8, 1.5, isNight, t);
      drawHouse(ctx, 11.2, 4.6, 2.4, 1.7, 24, 12, '#F5EFE2', '#DFD3BC', '#B45309', '#92400E', isNight, true);
      drawTree(ctx, 14.2, 2.2, 0.9);
      drawTree(ctx, 14.1, 6.0, 0.95);

      // 6. GANG DALAM (Rumah Kampung, Lapangan Kecil, & Warung Tenda Merah-Putih: gx 1..6.8, gy 10.6..15.5)
      // Lapangan olahraga mini bergaris putih
      drawIsoTile(ctx, 1.2, 10.8, 2.4, 1.8, '#4D9E65', '#FFFFFF');
      drawHouse(ctx, 4.1, 10.8, 2.0, 1.6, 19, 12, '#F3E8D2', '#DECFAF', '#C84B31', '#9E3822', isNight);
      drawHouse(ctx, 1.4, 13.2, 2.1, 1.6, 19, 12, '#EFE2C8', '#D8C7A8', '#2E6B47', '#204E33', isNight, true);
      // Warung kelontong dengan tenda merah-putih
      drawIsoBox(ctx, 4.3, 13.2, 2.1, 1.5, 18, '#FAF6EE', '#E5D9C3', '#D1C2A6');
      drawIsoBox(ctx, 4.2, 14.65, 2.2, 0.45, 8, '#DC2626', '#B91C1C', '#991B1B');
      drawTree(ctx, 6.6, 12.6, 0.9);

      // 7. UJUNG TAMAN (Pos Ronda, Kolam Taman, & Balai Warga/Mushola: gx 10.6..14.6, gy 10.6..15.5)
      // Kolam taman biru kecil
      drawIsoTile(ctx, 11.0, 11.0, 1.3, 1.1, '#60A5FA', '#E2E8F0');
      // Pos Ronda dengan atap terakota
      drawHouse(ctx, 13.0, 11.0, 1.3, 1.3, 16, 10, '#FAF6EE', '#E2D5BE', '#C84B31', '#9E3822', isNight);
      // Balai Warga / Mushola berkubah hijau
      drawHouse(ctx, 11.2, 13.0, 2.6, 1.8, 24, 12, '#FFFFFF', '#E5E7EB', '#3B7A57', '#26593D', isNight);
      const domeP = iso(12.5, 13.9);
      ctx.fillStyle = '#2E6B47';
      ctx.beginPath();
      ctx.arc(domeP.x, domeP.y - 38, 8, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#14532D';
      ctx.stroke();
      drawTree(ctx, 14.0, 14.4, 1.05);

      // Gapura Merah Putih di Pintu Masuk Perempatan
      drawIsoBox(ctx, 7.6, 7.6, 0.32, 0.32, 28, '#FFFFFF', '#DC2626', '#B91C1C');
      drawIsoBox(ctx, 10.05, 7.6, 0.32, 0.32, 28, '#FFFFFF', '#DC2626', '#B91C1C');

      // Visual Proyek Selesai di Peta 2D Isometrik (M2)
      const selesaiIds = new Set(run.proyek.filter((p) => p.status === 'selesai').map((p) => p.id));
      if (selesaiIds.has('proyek_gapura_rt')) {
        const gA = iso(7.76, 7.76);
        const gB = iso(10.2, 7.76);
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(gA.x, gA.y - 26);
        ctx.lineTo(gB.x, gB.y - 26);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (selesaiIds.has('proyek_cctv_perempatan')) {
        const cp = iso(10.15, 10.15);
        ctx.strokeStyle = '#1F2937';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cp.x, cp.y);
        ctx.lineTo(cp.x, cp.y - 26);
        ctx.stroke();
        ctx.fillStyle = Math.floor(t * 3) % 2 === 0 ? '#EF4444' : '#7F1D1D';
        ctx.beginPath();
        ctx.arc(cp.x + 2, cp.y - 26, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (selesaiIds.has('proyek_bank_sampah')) {
        drawIsoBox(ctx, 6.1, 13.6, 1.1, 1.0, 14, '#16A34A', '#15803D', '#166534');
      }
      if (selesaiIds.has('proyek_wifi_balai')) {
        const wp = iso(12.5, 13.9);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.4;
        for (let r = 1; r <= 2; r++) {
          ctx.beginPath();
          ctx.arc(wp.x, wp.y - 46, r * 5 + (t * 4) % 4, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      }
      if (selesaiIds.has('proyek_lampu_jalan')) {
        drawStreetLamp(ctx, 4.0, 7.4, isNight, isSunset);
        drawStreetLamp(ctx, 4.0, 10.5, isNight, isSunset);
      }

      // 8. Lampu Jalan di sepanjang trotoar
      drawStreetLamp(ctx, 7.4, 3.2, isNight, isSunset);
      drawStreetLamp(ctx, 7.4, 12.4, isNight, isSunset);
      drawStreetLamp(ctx, 10.5, 4.0, isNight, isSunset);
      drawStreetLamp(ctx, 10.5, 13.0, isNight, isSunset);
      drawStreetLamp(ctx, 13.6, 7.4, isNight, isSunset);

      // 9. Kendaraan & Warga berjalan di trotoar
      const drawCar = (gx: number, gy: number, color: string) => {
        const pos = iso(gx, gy);
        if (isNight) {
          const hl = ctx.createRadialGradient(pos.x, pos.y - 2, 1, pos.x + 8, pos.y + 4, 18);
          hl.addColorStop(0, 'rgba(254, 240, 138, 0.6)');
          hl.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = hl;
          ctx.beginPath();
          ctx.arc(pos.x + 4, pos.y + 2, 18, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = color;
        ctx.strokeStyle = '#1F2937';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(pos.x - 8, pos.y - 9, 16, 9, 3);
        ctx.fill();
        ctx.stroke();
        // Kaca mobil
        ctx.fillStyle = '#BAE6FD';
        ctx.fillRect(pos.x - 4, pos.y - 8, 8, 4);
      };

      drawCar(8.45, (t * 1.5) % 16.5, '#C84B31');
      drawCar(9.55, 16.5 - ((t * 1.3 + 6) % 16.5), '#2563EB');
      drawCar((t * 1.7 + 2) % 14.5, 8.45, '#16A34A'); // Ojol / Angkot hijau

      // Warga berjalan kaki di trotoar
      const walker1 = iso(7.5, 2 + ((t * 0.45) % 11));
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(walker1.x - 2, walker1.y - 7, 4, 6);
      ctx.fillStyle = '#2B2623';
      ctx.beginPath();
      ctx.arc(walker1.x, walker1.y - 9, 2.2, 0, Math.PI * 2);
      ctx.fill();

      const walker2 = iso(10.5, 13 - ((t * 0.4) % 9));
      ctx.fillStyle = '#EC4899';
      ctx.fillRect(walker2.x - 2, walker2.y - 7, 4, 6);
      ctx.fillStyle = '#2B2623';
      ctx.beginPath();
      ctx.arc(walker2.x, walker2.y - 9, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // 10. Label Lokasi & Kawasan bergaya Papi Kos
      const pPerempatan = iso(9.0, 9.0);
      drawPillLabel(ctx, pPerempatan.x, pPerempatan.y + 4, 'PEREMPATAN', '#4F46E5');

      const pKali = iso(16.2, 11.4);
      drawPillLabel(ctx, pKali.x, pKali.y, 'TEPI KALI RT', '#0284C7');

      const pSegera = iso(1.2, 2.4);
      drawPillLabel(ctx, pSegera.x, pSegera.y - 46, '🔒 KAWASAN RW • M2', '#374151', '#F9FAFB', '#9CA3AF');

      // 11. Label 4 Blok, Status Chip, & Pin Kasus Aktif (!)
      const nextHitZones: { blokId: string; sx: number; sy: number; r: number }[] = [];
      for (const blok of run.blokWarga) {
        const anchor = BLOCK_ANCHORS[blok.id];
        if (!anchor) continue;
        const p = iso(anchor.gx, anchor.gy);
        const labelY = p.y - 42;
        drawPillLabel(ctx, p.x, labelY, anchor.short, anchor.color);

        nextHitZones.push({
          blokId: blok.id,
          sx: originX + p.x * zoom,
          sy: originY + labelY * zoom,
          r: 46 * zoom,
        });

        // Cek kasus aktif pada blok ini
        const kasusBlok = run.kasusAktif.find(
          (k) => k.blokTargetId === blok.id && k.status === 'menunggu'
        );
        if (kasusBlok) {
          const def = casesPool.find((c) => c.id === kasusBlok.kasusId);
          const bounce = Math.sin(t * 5) * 3;
          const pinY = labelY - 24 + bounce;
          const singkat = def ? def.judul.slice(0, 22) + (def.judul.length > 22 ? '…' : '') : 'Laporan Baru!';
          drawStatusChip(ctx, p.x, pinY, `❗ ${singkat}`, '#FEF08A', '#7C2D12');
        }
      }
      hitZones = nextHitZones;

      ctx.restore();

      // 12. Overlay Hujan / Nuansa Malam Ringan
      if (isRain) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 55; i++) {
          const rx = (i * 97 + t * 150) % rect.width;
          const ry = (i * 53 + t * 340) % rect.height;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + 13);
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
    camX = Math.max(-360, Math.min(360, camX + dx));
    camY = Math.max(-260, Math.min(260, camY + dy));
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
    zoom = Math.max(0.65, Math.min(1.8, Number((zoom + delta).toFixed(2))));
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

  <!-- Kontrol Zoom & Reset Kamera di pojok kiri bawah -->
  <div class="fixed bottom-24 left-3 z-20 flex flex-col gap-1.5 sm:bottom-6">
    <button
      type="button"
      onclick={() => (zoom = Math.min(1.8, Number((zoom + 0.15).toFixed(2))))}
      class="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#D9CBB3] bg-white/95 text-base font-extrabold text-[#2B2623] shadow-md hover:bg-[#FAF6EE] active:scale-95"
      aria-label="Perbesar Peta"
    >
      +
    </button>
    <button
      type="button"
      onclick={() => (zoom = Math.max(0.65, Number((zoom - 0.15).toFixed(2))))}
      class="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#D9CBB3] bg-white/95 text-base font-extrabold text-[#2B2623] shadow-md hover:bg-[#FAF6EE] active:scale-95"
      aria-label="Perkecil Peta"
    >
      −
    </button>
    <button
      type="button"
      onclick={() => {
        camX = 0;
        camY = 25;
        zoom = 1.0;
      }}
      class="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#D9CBB3] bg-white/95 text-sm font-bold text-[#2B2623] shadow-md hover:bg-[#FAF6EE] active:scale-95"
      title="Reset Kamera"
      aria-label="Reset Kamera"
    >
      ⌖
    </button>
  </div>
</div>
