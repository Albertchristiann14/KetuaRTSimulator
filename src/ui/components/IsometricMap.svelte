<script lang="ts">
  import { onMount } from 'svelte';
  import { getCalendarByMonth, getCasesContent } from '../../engine';
  import type { Proyek, Run } from '../../engine';
  import { gameStore } from '../store';
  import type { WaktuSuasana } from '../store';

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
  let camY = $state(10);
  let zoom = $state(1.12);
  let isDragging = $state(false);
  let lastPointer = { x: 0, y: 0 };
  let dragDistance = 0;

  type SelectedTarget =
    | { kind: 'blok'; blokId: string }
    | { kind: 'proyek'; proyekId: string }
    | null;

  let selectedTarget = $state<SelectedTarget>(null);
  let hoveredKey = $state<string | null>(null);

  let infoBulan = $derived(getCalendarByMonth(run.bulan));
  const casesPool = getCasesContent();

  let selectedBlok = $derived.by(() => {
    const t = selectedTarget;
    if (!t || t.kind !== 'blok') return null;
    return run.blokWarga.find((b) => b.id === t.blokId) ?? null;
  });
  let selectedProyek: Proyek | null = $derived.by(() => {
    const t = selectedTarget;
    if (!t || t.kind !== 'proyek') return null;
    return run.proyek.find((p) => p.id === t.proyekId) ?? null;
  });
  let selectedBlokKasusCount = $derived(
    selectedBlok
      ? run.kasusAktif.filter((k) => k.blokTargetId === selectedBlok.id && k.status === 'menunggu')
          .length
      : 0
  );
  let selectedBlokTokoh = $derived(
    selectedBlok ? run.tokohKunci.filter((t) => t.blokId === selectedBlok.id) : []
  );

  const TILE_W = 64;
  const TILE_H = 32;
  const GRID = 34;
  const ROAD_A = 15;
  const ROAD_B = 16;
  const CANAL_START = 26;

  const STARS = Array.from({ length: 70 }, (_, i) => ({
    x: ((i * 197 + 31) % 1000) / 1000,
    y: ((i * 89 + 17) % 360) / 1000,
    r: (i % 3) * 0.5 + 0.7,
    phase: i * 0.75,
  }));

  // 6 Kavling Proyek Interaktif di atas peta (klik langsung untuk bangun!)
  const PROJECT_PLOTS: { id: string; gx: number; gy: number; w: number; d: number; short: string }[] = [
    { id: 'proyek_pos_ronda', gx: 19.0, gy: 18.8, w: 1.8, d: 1.8, short: 'Pos Ronda' },
    { id: 'proyek_bank_sampah', gx: 11.2, gy: 21.8, w: 2.0, d: 1.8, short: 'Bank Sampah' },
    { id: 'proyek_taman_bermain', gx: 22.0, gy: 21.8, w: 2.4, d: 2.0, short: 'Taman Anak' },
    { id: 'proyek_cctv_perempatan', gx: 18.2, gy: 13.4, w: 1.2, d: 1.2, short: 'CCTV Jalan' },
    { id: 'proyek_gapura_rt', gx: 14.5, gy: 13.4, w: 1.4, d: 1.2, short: 'Gapura RT' },
    { id: 'proyek_wifi_balai', gx: 19.4, gy: 22.2, w: 1.6, d: 1.4, short: 'WiFi Balai' },
  ];

  const BLOCK_ANCHORS: Record<string, { gx: number; gy: number; color: string; short: string }> = {
    blok_depan: { gx: 10.5, gy: 10.2, color: '#2E6B47', short: 'BLOK DEPAN' },
    gang_dalam: { gx: 10.2, gy: 20.4, color: '#D97706', short: 'GANG DALAM' },
    area_kos: { gx: 21.0, gy: 10.5, color: '#C84B31', short: 'AREA KOS UTAMA' },
    ujung_taman: { gx: 21.2, gy: 20.5, color: '#2563EB', short: 'UJUNG TAMAN' },
  };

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
    stroke: string | null = 'rgba(43, 38, 35, 0.06)'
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
    outline = 'rgba(43, 38, 35, 0.7)'
  ) {
    const b0 = iso(gx, gy);
    const b1 = iso(gx + w, gy);
    const b2 = iso(gx + w, gy + d);
    const b3 = iso(gx, gy + d);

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

    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(b2.x, b2.y - heightPx);
    ctx.lineTo(b1.x, b1.y - heightPx);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
    ctx.stroke();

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
    isNight: boolean,
    withToren = false
  ) {
    drawIsoTile(ctx, gx - 0.12, gy - 0.12, w + 0.24, d + 0.24, 'rgba(0,0,0,0.09)', null);
    drawIsoBox(ctx, gx, gy, w, d, wallH, wallLeft, wallLeft, wallRight);

    const winColor = isNight ? '#FDE047' : '#8CC5E3';
    ctx.strokeStyle = 'rgba(43,38,35,0.7)';
    ctx.lineWidth = 0.75;

    const doorP = iso(gx + w * 0.35, gy + d);
    ctx.fillStyle = '#7C4D32';
    ctx.fillRect(doorP.x - 3.5, doorP.y - 11, 6.5, 10);
    ctx.strokeRect(doorP.x - 3.5, doorP.y - 11, 6.5, 10);

    const w1 = iso(gx + w * 0.72, gy + d);
    ctx.fillStyle = winColor;
    ctx.fillRect(w1.x - 3.5, w1.y - 13, 6.5, 6.5);
    ctx.strokeRect(w1.x - 3.5, w1.y - 13, 6.5, 6.5);

    const w2 = iso(gx + w, gy + d * 0.45);
    ctx.fillRect(w2.x - 3, w2.y - 13, 6.5, 6.5);
    ctx.strokeRect(w2.x - 3, w2.y - 13, 6.5, 6.5);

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
      ctx.strokeStyle = 'rgba(43,38,35,0.72)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    };

    drawFace(r0, r3, roofColor);
    drawFace(r0, r1, roofDark);
    drawFace(r3, r2, roofColor);
    drawFace(r1, r2, roofDark);

    if (withToren) {
      const tp = iso(gx + 0.35, gy + 0.35);
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.roundRect(tp.x - 3.5, tp.y - wallH - 10, 7, 8, 2);
      ctx.fill();
    }
  }

  function drawCutawayKosUtama(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    isNight: boolean,
    t: number
  ) {
    const w = 3.6;
    const d = 2.4;
    const floorH = 22;
    const floors = 3;
    const totalH = floorH * floors;

    drawIsoTile(ctx, gx - 0.15, gy - 0.15, w + 0.3, d + 0.3, 'rgba(0,0,0,0.12)', null);
    drawIsoBox(ctx, gx, gy, w, d, totalH, '#FAF6EE', '#EFE7D6', '#DDD0BA', '#2B2623');

    const rightA = iso(gx + w, gy);
    const rightB = iso(gx + w, gy + d);
    const dx = rightB.x - rightA.x;
    const dy = rightB.y - rightA.y;

    for (let f = 0; f < floors; f++) {
      const yBottomOff = f * floorH;
      const yTopOff = (f + 1) * floorH - 3;

      ctx.beginPath();
      ctx.moveTo(rightA.x + dx * 0.06, rightA.y + dy * 0.06 - yBottomOff - 2);
      ctx.lineTo(rightA.x + dx * 0.94, rightA.y + dy * 0.94 - yBottomOff - 2);
      ctx.lineTo(rightA.x + dx * 0.94, rightA.y + dy * 0.94 - yTopOff);
      ctx.lineTo(rightA.x + dx * 0.06, rightA.y + dy * 0.06 - yTopOff);
      ctx.closePath();
      ctx.fillStyle = isNight ? '#FDE68A' : '#FFF7E0';
      ctx.fill();
      ctx.strokeStyle = '#6B5F55';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      for (let room = 0; room < 3; room++) {
        const u0 = 0.06 + room * 0.293;
        const uMid = u0 + 0.145;
        const rx = rightA.x + dx * uMid;
        const ry = rightA.y + dy * uMid - yBottomOff - 6;

        ctx.fillStyle = room % 2 === 0 ? '#D97706' : '#3B7A57';
        ctx.fillRect(rx - 5, ry - 3, 10, 4);

        const bob = Math.sin(t * 2 + f + room) * 1.1;
        ctx.fillStyle = '#2B2623';
        ctx.beginPath();
        ctx.arc(rx + 2, ry - 8 + bob, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = room === 1 ? '#C84B31' : '#2563EB';
        ctx.fillRect(rx, ry - 6 + bob, 4, 5);

        if (room > 0) {
          const sx = rightA.x + dx * u0;
          const sy = rightA.y + dy * u0;
          ctx.beginPath();
          ctx.moveTo(sx, sy - yBottomOff - 2);
          ctx.lineTo(sx, sy - yTopOff);
          ctx.strokeStyle = '#9C8C74';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }
    }

    const leftA = iso(gx, gy + d);
    const leftB = iso(gx + w, gy + d);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    for (let f = 0; f < floors; f++) {
      const y0 = f * floorH + 2;
      const y1 = (f + 1) * floorH - 2;
      ctx.beginPath();
      ctx.moveTo(leftA.x + (leftB.x - leftA.x) * 0.18, leftA.y + (leftB.y - leftA.y) * 0.18 - y0);
      ctx.lineTo(leftA.x + (leftB.x - leftA.x) * 0.62, leftA.y + (leftB.y - leftA.y) * 0.62 - y1);
      ctx.stroke();
    }

    const topP = iso(gx + 0.9, gy + 0.7);
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.roundRect(topP.x - 5, topP.y - totalH - 12, 10, 11, 3);
    ctx.fill();
    ctx.strokeStyle = '#1E3A8A';
    ctx.stroke();
  }

  function drawBackgroundTower(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    w: number,
    d: number,
    h: number,
    isNight: boolean
  ) {
    drawIsoBox(ctx, gx, gy, w, d, h, '#B6BEC7', '#949EA9', '#7B8591', 'rgba(43,38,35,0.42)');
    const rows = Math.max(2, Math.floor(h / 13));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 4; c++) {
        const lit = isNight && (r * 3 + c * 5 + Math.floor(gx)) % 3 !== 0;
        const p = iso(gx + w, gy + (d * (c + 0.5)) / 4);
        ctx.fillStyle = lit ? '#FDE047' : '#CBD5E1';
        ctx.fillRect(p.x - 4, p.y - 10 - r * 11, 4.5, 5.5);
      }
    }
  }

  function drawTree(ctx: CanvasRenderingContext2D, gx: number, gy: number, scale = 1) {
    const p = iso(gx, gy);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, 8.5 * scale, 4.2 * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fill();

    ctx.fillStyle = '#7C5338';
    ctx.fillRect(p.x - 1.7 * scale, p.y - 11 * scale, 3.4 * scale, 11 * scale);

    ctx.beginPath();
    ctx.arc(p.x, p.y - 15.5 * scale, 9 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#3F8F54';
    ctx.fill();
    ctx.strokeStyle = 'rgba(43,38,35,0.6)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.x - 2.3 * scale, p.y - 18 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#63B875';
    ctx.fill();
  }

  function drawStreetLamp(ctx: CanvasRenderingContext2D, gx: number, gy: number, isNight: boolean, isSunset: boolean) {
    const p = iso(gx, gy);
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - 19);
    ctx.lineTo(p.x + 3.5, p.y - 21);
    ctx.stroke();

    if (isNight || isSunset) {
      const grad = ctx.createRadialGradient(p.x + 3.5, p.y - 18, 1, p.x + 3.5, p.y - 5, isNight ? 26 : 15);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x + 3.5, p.y - 6, isNight ? 26 : 15, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isNight || isSunset ? '#FEF08A' : '#E5E7EB';
    ctx.beginPath();
    ctx.arc(p.x + 3.5, p.y - 21, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPillLabel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    bg: string,
    fg = '#FFFFFF',
    highlight = false
  ) {
    ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 16;
    const h = 20;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 10);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = highlight ? '#FDE047' : 'rgba(255,255,255,0.92)';
    ctx.lineWidth = highlight ? 2.6 : 1.5;
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }

  function drawSignboard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    line1: string,
    line2: string,
    bg: string,
    fg: string,
    highlight: boolean
  ) {
    ctx.font = '800 9px "Segoe UI", system-ui, sans-serif';
    const w = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 14;
    const h = 26;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 5);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = highlight ? '#FFFFFF' : '#2B2623';
    ctx.lineWidth = highlight ? 2.2 : 1.1;
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line1, x, y - 5);
    ctx.font = '700 8.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(line2, x, y + 6);
  }

  type HitZone =
    | { key: string; kind: 'blok'; blokId: string; sx: number; sy: number; r: number }
    | { key: string; kind: 'proyek'; proyekId: string; sx: number; sy: number; r: number };

  let hitZones: HitZone[] = [];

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

      // 1. Langit
      ctx.save();
      ctx.scale(dpr, dpr);
      const skyGrad = ctx.createLinearGradient(0, 0, 0, rect.height);
      if (isNight) {
        skyGrad.addColorStop(0, '#0F1B33');
        skyGrad.addColorStop(1, '#243B5E');
      } else if (isSunset) {
        skyGrad.addColorStop(0, '#4A6FA5');
        skyGrad.addColorStop(0.55, '#E39A72');
        skyGrad.addColorStop(1, '#F6C68E');
      } else {
        skyGrad.addColorStop(0, isRain ? '#7E9DB0' : '#80BCD9');
        skyGrad.addColorStop(1, isRain ? '#B2C8D4' : '#C8E6F2');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, rect.width, rect.height);

      if (isNight) {
        for (const s of STARS) {
          const alpha = 0.35 + 0.6 * Math.sin(t * 1.8 + s.phase);
          ctx.fillStyle = `rgba(255, 250, 220, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(s.x * rect.width, s.y * rect.height, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        const mx = rect.width * 0.34;
        const my = 90;
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(mx, my, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#152542';
        ctx.beginPath();
        ctx.arc(mx + 6, my - 4, 14, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = isSunset ? 'rgba(255,228,196,0.68)' : 'rgba(255,255,255,0.75)';
        const c1 = ((t * 6.5) % (rect.width + 220)) - 110;
        ctx.beginPath();
        ctx.ellipse(c1, 86, 48, 15, 0, 0, Math.PI * 2);
        ctx.ellipse(c1 + 24, 80, 28, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pusat kamera tepat di perempatan utama (16, 16)
      const centerIso = iso(16, 16);
      const originX = rect.width / 2 - centerIso.x * zoom + camX;
      const originY = rect.height / 2 - centerIso.y * zoom + camY;
      ctx.translate(originX, originY);
      ctx.scale(zoom, zoom);

      // 2. Grid Tanah Luas 34x34
      for (let gx = 0; gx < GRID; gx++) {
        for (let gy = 0; gy < GRID; gy++) {
          const isRoadX = gx === ROAD_A || gx === ROAD_B;
          const isRoadY = gy === ROAD_A || gy === ROAD_B;
          const isAlley =
            (gx === 8 && gy >= 6 && gy <= 26) ||
            (gy === 24 && gx >= 5 && gx < CANAL_START);
          const isSidewalk =
            !isRoadX &&
            !isRoadY &&
            (gx === ROAD_A - 1 || gx === ROAD_B + 1 || gy === ROAD_A - 1 || gy === ROAD_B + 1) &&
            gx < CANAL_START;

          if (gx >= CANAL_START) {
            const wave = Math.sin(t * 2 + gy * 0.8 + gx * 0.4) > 0 ? '#57ACC9' : '#4E9FBE';
            drawIsoTile(ctx, gx, gy, 1, 1, wave, 'rgba(255,255,255,0.12)');
          } else if (gx === CANAL_START - 1) {
            // Jalur jogging tepi kali
            drawIsoTile(ctx, gx, gy, 1, 1, '#D6C7AE', 'rgba(43,38,35,0.1)');
          } else if (isRoadX || isRoadY) {
            drawIsoTile(ctx, gx, gy, 1, 1, '#2D3138', '#24272D');
          } else if (isSidewalk) {
            drawIsoTile(ctx, gx, gy, 1, 1, '#DDD7CC', 'rgba(43,38,35,0.1)');
          } else if (isAlley) {
            drawIsoTile(ctx, gx, gy, 1, 1, '#C9BFA9', 'rgba(43,38,35,0.1)');
          } else if (gx >= 19 && gx <= 24 && gy >= 19 && gy <= 23) {
            // Taman Hijau Ujung Taman
            drawIsoTile(ctx, gx, gy, 1, 1, '#7EC86F', 'rgba(43,38,35,0.05)');
          } else if (gx >= 4 && gx <= 7 && gy >= 20 && gy <= 23) {
            // Pelataran Pasar Pagi
            drawIsoTile(ctx, gx, gy, 1, 1, '#E6D4B3', 'rgba(120,90,50,0.12)');
          } else {
            const checker = (gx + gy) % 2 === 0;
            drawIsoTile(ctx, gx, gy, 1, 1, checker ? '#99D27A' : '#91CB72', 'rgba(43,38,35,0.04)');
          }
        }
      }

      // Marka jalan & zebra cross
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 7]);
      let pA = iso(ROAD_B, 0.5);
      let pB = iso(ROAD_B, GRID - 0.5);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();

      pA = iso(0.5, ROAD_B);
      pB = iso(CANAL_START - 0.5, ROAD_B);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let z = 0; z < 4; z++) {
        drawIsoTile(ctx, ROAD_A + 0.15 + z * 0.45, ROAD_A - 0.4, 0.24, 0.35, '#F8FAFC', null);
        drawIsoTile(ctx, ROAD_A - 0.4, ROAD_A + 0.15 + z * 0.45, 0.35, 0.24, '#F8FAFC', null);
      }

      // Lapangan olahraga mini (Gang Dalam, tanpa tertimpa bangunan)
      drawIsoTile(ctx, 9.2, 18.4, 3.0, 2.2, '#4D9E65', '#FFFFFF');
      // Kolam kecil taman (Ujung Taman, terpisah rapi)
      drawIsoTile(ctx, 21.6, 18.6, 1.8, 1.4, '#60A5FA', '#E2E8F0');

      // 3. Kumpulkan SELURUH objek 3D ke drawList untuk di-sort ketat berdasarkan depth (gx + gy)
      const drawList: { depth: number; draw: () => void }[] = [];
      const addObj = (gx: number, gy: number, w: number, d: number, draw: () => void) => {
        drawList.push({ depth: gx + w * 0.5 + (gy + d * 0.5), draw });
      };

      // Jembatan Tepi Kali
      addObj(CANAL_START - 0.2, ROAD_A, 4.4, 2.0, () => {
        drawIsoBox(ctx, CANAL_START - 0.2, ROAD_A, 4.4, 2.0, 6, '#CBD5E1', '#94A3B8', '#64748B');
        drawIsoBox(ctx, CANAL_START - 0.1, ROAD_A - 0.05, 4.2, 0.14, 11, '#FACC15', '#EAB308', '#CA8A04');
        drawIsoBox(ctx, CANAL_START - 0.1, ROAD_B + 0.9, 4.2, 0.14, 11, '#FACC15', '#EAB308', '#CA8A04');
      });

      // Gedung Latar Belakang Kawasan RW (utara-barat, tidak bertabrakan)
      const bgTowers: [number, number, number, number, number][] = [
        [2.5, 2.5, 2.6, 2.0, 48],
        [6.0, 2.5, 2.4, 2.0, 44],
        [2.5, 5.5, 2.6, 2.0, 42],
        [2.5, 9.0, 2.4, 2.0, 40],
        [10.0, 2.5, 2.8, 2.0, 46],
        [19.0, 2.5, 2.6, 2.0, 45],
        [22.4, 2.5, 2.4, 2.0, 42],
      ];
      for (const [bx, by, bw, bd, bh] of bgTowers) {
        addObj(bx, by, bw, bd, () => drawBackgroundTower(ctx, bx, by, bw, bd, bh, isNight));
      }

      // BLOK DEPAN (Perumahan tertata rapi dalam grid 2x3 tanpa overlap!)
      const depanHomes: [number, number, string, string, string, string, boolean][] = [
        [9.4, 6.2, '#FBF6EB', '#E4D8C1', '#C84B31', '#9E3822', true],
        [12.0, 6.2, '#FFFDF7', '#E8DEC9', '#2E6B47', '#204E33', false],
        [9.4, 9.2, '#F8F0E0', '#E0D2B8', '#D97706', '#B45309', false],
        [12.0, 9.2, '#FAF6EE', '#DFD3BC', '#C84B31', '#9E3822', true],
        [5.4, 9.2, '#F5EFE2', '#DFD3BC', '#2563EB', '#1D4ED8', false],
        [5.4, 12.0, '#FFF7ED', '#FDE8C8', '#2E6B47', '#204E33', false],
        [9.4, 12.0, '#FBF6EB', '#E4D8C1', '#C84B31', '#9E3822', false],
      ];
      for (const h of depanHomes) {
        addObj(h[0], h[1], 1.9, 1.7, () =>
          drawHouse(ctx, h[0], h[1], 1.9, 1.7, 20, 12, h[2], h[3], h[4], h[5], isNight, h[6])
        );
      }

      // AREA KOS UTAMA (Gedung Hero Cutaway 3 Lantai + Rumah Kos tertata rapi tanpa overlap!)
      addObj(19.2, 6.2, 3.6, 2.4, () => drawCutawayKosUtama(ctx, 19.2, 6.2, isNight, t));
      const kosHomes: [number, number, string, string, string, string, boolean][] = [
        [19.2, 10.2, '#F5EFE2', '#DFD3BC', '#B45309', '#92400E', true],
        [22.4, 10.2, '#FAF6EE', '#E5D9C3', '#C84B31', '#9E3822', false],
        [22.4, 12.6, '#F8FAFC', '#E2E8F0', '#2E6B47', '#204E33', true],
      ];
      for (const h of kosHomes) {
        addObj(h[0], h[1], 2.1, 1.7, () =>
          drawHouse(ctx, h[0], h[1], 2.1, 1.7, 22, 12, h[2], h[3], h[4], h[5], isNight, h[6])
        );
      }

      // GANG DALAM (Kampung, Warung tenda merah-putih, & Pasar Pagi — semua terpisah rapi!)
      const gangHomes: [number, number, string, string, string, string, boolean][] = [
        [5.4, 18.2, '#F3E8D2', '#DECFAF', '#C84B31', '#9E3822', false],
        [9.2, 21.8, '#EFE2C8', '#D8C7A8', '#2E6B47', '#204E33', true],
        [5.4, 25.8, '#FEF3C7', '#FDE68A', '#D97706', '#B45309', false],
        [9.2, 25.8, '#F7EFE0', '#DFD2BA', '#C84B31', '#9E3822', false],
        [12.2, 25.8, '#F5EFE2', '#DFD3BC', '#2563EB', '#1D4ED8', true],
      ];
      for (const h of gangHomes) {
        addObj(h[0], h[1], 1.9, 1.6, () =>
          drawHouse(ctx, h[0], h[1], 1.9, 1.6, 19, 11, h[2], h[3], h[4], h[5], isNight, h[6])
        );
      }

      // Warung Kelontong tenda merah-putih (Gang Dalam)
      addObj(12.6, 18.4, 1.9, 1.5, () => {
        drawIsoBox(ctx, 12.6, 18.4, 1.9, 1.5, 18, '#FAF6EE', '#E5D9C3', '#D1C2A6');
        drawIsoBox(ctx, 12.5, 19.85, 2.0, 0.4, 8, '#DC2626', '#B91C1C', '#991B1B');
      });

      // Deretan Kios Pasar Pagi
      for (let i = 0; i < 3; i++) {
        const px = 4.4 + i * 1.1;
        addObj(px, 21.2, 0.9, 1.3, () => {
          drawIsoBox(ctx, px, 21.2, 0.9, 1.3, 14, '#FAF6EE', '#E8DCC6', '#D6C8AE');
          drawIsoBox(ctx, px - 0.02, 22.45, 0.95, 0.35, 7, i % 2 === 0 ? '#DC2626' : '#F8FAFC', '#B91C1C', '#E2E8F0');
        });
      }

      // UJUNG TAMAN (Balai Warga/Mushola berkubah & rumah tepi taman)
      addObj(19.0, 25.6, 2.8, 1.9, () => {
        drawHouse(ctx, 19.0, 25.6, 2.8, 1.9, 24, 12, '#FFFFFF', '#E5E7EB', '#3B7A57', '#26593D', isNight);
        const domeP = iso(20.4, 26.55);
        ctx.fillStyle = '#2E6B47';
        ctx.beginPath();
        ctx.arc(domeP.x, domeP.y - 38, 8, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = '#14532D';
        ctx.stroke();
      });
      addObj(22.6, 25.6, 2.0, 1.7, () =>
        drawHouse(ctx, 22.6, 25.6, 2.0, 1.7, 20, 12, '#FAF6EE', '#E2D5BE', '#C84B31', '#9E3822', isNight)
      );

      // 4. Kavling Proyek Interaktif (6 plot di peta)
      for (const plot of PROJECT_PLOTS) {
        const proj = run.proyek.find((p) => p.id === plot.id);
        if (!proj) continue;
        const isHovered = hoveredKey === `proyek:${plot.id}`;
        const isSelected = selectedTarget?.kind === 'proyek' && selectedTarget.proyekId === plot.id;

        addObj(plot.gx, plot.gy, plot.w, plot.d, () => {
          // Highlight tepi kavling saat hover/selected
          if (isHovered || isSelected) {
            drawIsoTile(ctx, plot.gx - 0.1, plot.gy - 0.1, plot.w + 0.2, plot.d + 0.2, 'rgba(253, 224, 71, 0.35)', '#FDE047');
          }

          if (proj.status === 'selesai') {
            if (plot.id === 'proyek_pos_ronda') {
              drawHouse(ctx, plot.gx, plot.gy, 1.6, 1.5, 16, 10, '#FAF6EE', '#E2D5BE', '#C84B31', '#9E3822', isNight);
            } else if (plot.id === 'proyek_bank_sampah') {
              drawIsoBox(ctx, plot.gx, plot.gy, 1.8, 1.5, 16, '#22C55E', '#16A34A', '#15803D');
            } else if (plot.id === 'proyek_taman_bermain') {
              drawIsoTile(ctx, plot.gx, plot.gy, plot.w, plot.d, '#4ADE80', '#FFFFFF');
              drawIsoBox(ctx, plot.gx + 0.4, plot.gy + 0.4, 0.7, 0.7, 14, '#FACC15', '#EAB308', '#CA8A04');
              drawIsoBox(ctx, plot.gx + 1.3, plot.gy + 0.9, 0.7, 0.6, 10, '#38BDF8', '#0284C7', '#0369A1');
            } else if (plot.id === 'proyek_cctv_perempatan') {
              const cp = iso(plot.gx + 0.6, plot.gy + 0.6);
              ctx.strokeStyle = '#1F2937';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.moveTo(cp.x, cp.y);
              ctx.lineTo(cp.x, cp.y - 28);
              ctx.stroke();
              ctx.fillStyle = Math.floor(t * 3) % 2 === 0 ? '#EF4444' : '#7F1D1D';
              ctx.beginPath();
              ctx.arc(cp.x + 2, cp.y - 28, 3, 0, Math.PI * 2);
              ctx.fill();
            } else if (plot.id === 'proyek_gapura_rt') {
              drawIsoBox(ctx, plot.gx, plot.gy, 0.35, 0.35, 28, '#FFFFFF', '#DC2626', '#B91C1C');
              drawIsoBox(ctx, plot.gx + 2.8, plot.gy, 0.35, 0.35, 28, '#FFFFFF', '#DC2626', '#B91C1C');
              const gA = iso(plot.gx + 0.18, plot.gy + 0.18);
              const gB = iso(plot.gx + 2.98, plot.gy + 0.18);
              ctx.strokeStyle = '#DC2626';
              ctx.lineWidth = 6;
              ctx.beginPath();
              ctx.moveTo(gA.x, gA.y - 26);
              ctx.lineTo(gB.x, gB.y - 26);
              ctx.stroke();
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2;
              ctx.stroke();
            } else if (plot.id === 'proyek_wifi_balai') {
              const wp = iso(plot.gx + 0.8, plot.gy + 0.7);
              ctx.strokeStyle = '#334155';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(wp.x, wp.y);
              ctx.lineTo(wp.x, wp.y - 24);
              ctx.stroke();
              ctx.strokeStyle = '#38BDF8';
              ctx.lineWidth = 1.6;
              for (let r = 1; r <= 2; r++) {
                ctx.beginPath();
                ctx.arc(wp.x, wp.y - 26, r * 5 + (t * 4) % 4, Math.PI * 1.15, Math.PI * 1.85);
                ctx.stroke();
              }
            }
          } else if (proj.status === 'berjalan') {
            // Lahan konstruksi aktif
            drawIsoTile(ctx, plot.gx, plot.gy, plot.w, plot.d, '#D6C7AE', '#B45309');
            drawIsoBox(ctx, plot.gx + 0.25, plot.gy + 0.25, plot.w - 0.5, plot.d - 0.5, 10, '#FDE68A', '#F59E0B', '#D97706');
          } else {
            // Lahan siap bangun berpagar kayu (ala kavling DIJUAL Papi Kos)
            drawIsoTile(ctx, plot.gx, plot.gy, plot.w, plot.d, '#C4B69C', '#8C7B63');
          }
        });
      }

      // 5. Pohon & Lampu Jalan rapi di pinggir trotoar
      const trees: [number, number, number][] = [
        [14.2, 6.8, 0.95], [14.2, 10.6, 0.9], [14.2, 19.6, 0.95], [14.2, 23.2, 1.0],
        [18.2, 6.8, 0.9], [18.2, 11.2, 0.95], [24.2, 8.2, 1.0], [24.2, 19.2, 1.0],
        [24.2, 23.0, 0.95], [7.2, 14.2, 0.9], [11.2, 14.2, 0.95], [21.8, 14.2, 0.9],
      ];
      for (const [tx, ty, ts] of trees) {
        addObj(tx, ty, 0.4, 0.4, () => drawTree(ctx, tx, ty, ts));
      }

      const lamps: [number, number][] = [
        [14.4, 8.2], [14.4, 12.6], [14.4, 18.2], [14.4, 22.4],
        [17.6, 8.2], [17.6, 12.6], [17.6, 18.2], [17.6, 22.4],
        [9.5, 14.4], [22.5, 14.4], [9.5, 17.6], [22.5, 17.6],
      ];
      for (const [lx, ly] of lamps) {
        addObj(lx, ly, 0.2, 0.2, () => drawStreetLamp(ctx, lx, ly, isNight, isSunset));
      }

      // 6. Kendaraan & Warga berjalan (juga masuk depth-sort!)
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
        ctx.fillStyle = '#BAE6FD';
        ctx.fillRect(pos.x - 4, pos.y - 8, 8, 4);
      };

      const car1Y = (t * 1.6) % 29;
      addObj(ROAD_A + 0.45, car1Y, 0.5, 0.5, () => drawCar(ROAD_A + 0.45, car1Y, '#C84B31'));

      const car2Y = 29 - ((t * 1.4 + 10) % 29);
      addObj(ROAD_B + 0.55, car2Y, 0.5, 0.5, () => drawCar(ROAD_B + 0.55, car2Y, '#2563EB'));

      const car3X = (t * 1.8 + 4) % (CANAL_START - 2);
      addObj(car3X, ROAD_A + 0.45, 0.5, 0.5, () => drawCar(car3X, ROAD_A + 0.45, '#16A34A'));

      const w1Y = 5 + ((t * 0.55) % 20);
      addObj(14.5, w1Y, 0.2, 0.2, () => {
        const p = iso(14.5, w1Y);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(p.x - 2, p.y - 7, 4, 6);
        ctx.fillStyle = '#2B2623';
        ctx.beginPath();
        ctx.arc(p.x, p.y - 9, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });

      const w2Y = 24 - ((t * 0.45) % 18);
      addObj(17.5, w2Y, 0.2, 0.2, () => {
        const p = iso(17.5, w2Y);
        ctx.fillStyle = '#EC4899';
        ctx.fillRect(p.x - 2, p.y - 7, 4, 6);
        ctx.fillStyle = '#2B2623';
        ctx.beginPath();
        ctx.arc(p.x, p.y - 9, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Eksekusi Painter's Algorithm (urut belakang -> depan, 0 tumpang tindih!)
      drawList.sort((a, b) => a.depth - b.depth);
      for (const item of drawList) {
        item.draw();
      }

      // 7. Overlay Label Lokasi, Papan Proyek Interaktif, & Pin Kasus (!)
      const pPerempatan = iso(ROAD_A + 0.9, ROAD_A + 0.9);
      drawPillLabel(ctx, pPerempatan.x, pPerempatan.y + 2, 'PEREMPATAN RT 01', '#4F46E5');

      const pKali = iso(CANAL_START + 1.8, 19.6);
      drawPillLabel(ctx, pKali.x, pKali.y, 'TEPI KALI RT', '#0284C7');

      const pPasar = iso(5.6, 22.2);
      drawPillLabel(ctx, pPasar.x, pPasar.y - 18, 'PASAR PAGI', '#B45309');

      const nextHitZones: HitZone[] = [];

      // Papan Proyek Interaktif (kuning ala Papi Kos!)
      for (const plot of PROJECT_PLOTS) {
        const proj = run.proyek.find((p) => p.id === plot.id);
        if (!proj) continue;
        const p = iso(plot.gx + plot.w * 0.5, plot.gy + plot.d * 0.5);
        const sy = p.y - (proj.status === 'selesai' ? 28 : 14);
        const key = `proyek:${plot.id}`;
        const highlight = hoveredKey === key || (selectedTarget?.kind === 'proyek' && selectedTarget.proyekId === plot.id);

        if (proj.status === 'tersedia') {
          drawSignboard(
            ctx,
            p.x,
            sy,
            `🔨 ${plot.short}`,
            `Rp${(proj.biayaKas / 1000).toFixed(0)}rb • Klik`,
            '#FDE047',
            '#2B2623',
            highlight
          );
        } else if (proj.status === 'berjalan') {
          drawSignboard(
            ctx,
            p.x,
            sy,
            `🚧 ${plot.short}`,
            `${proj.progres}/${proj.durasiMinggu} minggu`,
            '#FB923C',
            '#FFFFFF',
            highlight
          );
        } else {
          drawPillLabel(ctx, p.x, sy, `✓ ${plot.short}`, '#16A34A', '#FFFFFF', highlight);
        }

        nextHitZones.push({
          key,
          kind: 'proyek',
          proyekId: plot.id,
          sx: originX + p.x * zoom,
          sy: originY + sy * zoom,
          r: 36 * zoom,
        });
      }

      // Label 4 Blok & Pin Kasus Aktif (!)
      for (const blok of run.blokWarga) {
        const anchor = BLOCK_ANCHORS[blok.id];
        if (!anchor) continue;
        const p = iso(anchor.gx, anchor.gy);
        const labelY = p.y - 38;
        const key = `blok:${blok.id}`;
        const highlight = hoveredKey === key || (selectedTarget?.kind === 'blok' && selectedTarget.blokId === blok.id);

        drawPillLabel(ctx, p.x, labelY, anchor.short, anchor.color, '#FFFFFF', highlight);

        nextHitZones.push({
          key,
          kind: 'blok',
          blokId: blok.id,
          sx: originX + p.x * zoom,
          sy: originY + labelY * zoom,
          r: 44 * zoom,
        });

        const kasusBlok = run.kasusAktif.find(
          (k) => k.blokTargetId === blok.id && k.status === 'menunggu'
        );
        if (kasusBlok) {
          const def = casesPool.find((c) => c.id === kasusBlok.kasusId);
          const bounce = Math.sin(t * 5) * 3;
          const pinY = labelY - 24 + bounce;
          const singkat = def ? def.judul.slice(0, 22) + (def.judul.length > 22 ? '…' : '') : 'Laporan!';
          drawSignboard(ctx, p.x, pinY, `❗ KASUS AKTIF`, singkat, '#FEF08A', '#7C2D12', false);
        }
      }

      hitZones = nextHitZones;
      ctx.restore();

      // 8. Efek Hujan
      if (isRain) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.38)';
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

  function findHit(clientX: number, clientY: number): HitZone | null {
    if (!canvasEl) return null;
    const rect = canvasEl.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    for (const hz of hitZones) {
      if (Math.hypot(px - hz.sx, py - hz.sy) <= hz.r) {
        return hz;
      }
    }
    return null;
  }

  function handlePointerDown(e: PointerEvent) {
    isDragging = true;
    dragDistance = 0;
    lastPointer = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: PointerEvent) {
    if (isDragging) {
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      dragDistance += Math.abs(dx) + Math.abs(dy);
      camX = Math.max(-720, Math.min(720, camX + dx));
      camY = Math.max(-480, Math.min(480, camY + dy));
      lastPointer = { x: e.clientX, y: e.clientY };
    } else {
      const hit = findHit(e.clientX, e.clientY);
      hoveredKey = hit ? hit.key : null;
    }
  }

  function handlePointerUp(e: PointerEvent) {
    if (!isDragging) return;
    isDragging = false;
    if (dragDistance < 8) {
      const hit = findHit(e.clientX, e.clientY);
      if (hit) {
        if (hit.kind === 'proyek') {
          selectedTarget = { kind: 'proyek', proyekId: hit.proyekId };
        } else {
          selectedTarget = { kind: 'blok', blokId: hit.blokId };
        }
      } else {
        selectedTarget = null;
      }
    }
  }

  function handleWheel(e: WheelEvent) {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    zoom = Math.max(0.65, Math.min(1.85, Number((zoom + delta).toFixed(2))));
  }
</script>

<div class="relative h-full w-full select-none overflow-hidden">
  <canvas
    bind:this={canvasEl}
    onpointerdown={handlePointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onwheel={handleWheel}
    class="block h-full w-full touch-none {hoveredKey
      ? 'cursor-pointer'
      : isDragging
        ? 'cursor-grabbing'
        : 'cursor-grab'}"
  ></canvas>

  <!-- Kartu Interaktif Langsung di Peta saat klik Blok atau Kavling Proyek -->
  {#if selectedProyek}
    {@const kurangKas = run.kas < selectedProyek.biayaKas}
    {@const kurangEnergi = run.energi < selectedProyek.biayaEnergi}
    {@const kurangRW =
      selectedProyek.minReputasiRW !== undefined && run.reputasiRW < selectedProyek.minReputasiRW}
    <div class="panel-rise fixed bottom-24 left-1/2 z-30 w-[92%] max-w-[360px] -translate-x-1/2 rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE]/95 p-3.5 shadow-2xl backdrop-blur-md">
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="text-[10px] font-extrabold uppercase tracking-wider text-[#C84B31]">
            Kavling Proyek Lingkungan
          </div>
          <div class="text-sm font-extrabold text-[#2B2623]">{selectedProyek.nama}</div>
        </div>
        <button
          type="button"
          onclick={() => (selectedTarget = null)}
          class="rounded-lg px-1.5 py-0.5 text-xs font-bold text-[#6B5F55] hover:bg-[#EFE5D1]"
        >
          ✕
        </button>
      </div>
      <p class="mt-1 text-xs text-[#5C534B]">{selectedProyek.efekPasif}</p>
      <div class="mt-2 flex items-center justify-between text-[11px] font-bold text-[#6B5F55]">
        <span>💰 Rp{selectedProyek.biayaKas.toLocaleString('id-ID')}</span>
        <span>⚡ {selectedProyek.biayaEnergi} Energi</span>
        <span>⏱️ {selectedProyek.durasiMinggu} Mgg</span>
      </div>

      {#if selectedProyek.status === 'tersedia'}
        <button
          type="button"
          disabled={kurangKas || kurangEnergi || kurangRW}
          onclick={() => {
            if (selectedProyek) gameStore.mulaiProyek(selectedProyek.id);
          }}
          class="mt-2.5 w-full rounded-xl bg-[#C84B31] py-2 text-xs font-extrabold text-white shadow hover:bg-[#B03E26] disabled:opacity-45"
        >
          {kurangRW
            ? `Butuh Reputasi RW ≥ ${selectedProyek.minReputasiRW}`
            : kurangKas
              ? 'Kas RT Belum Cukup'
              : kurangEnergi
                ? 'Energi Tidak Cukup'
                : '🔨 Bangun Sekarang di Lokasi Ini'}
        </button>
      {:else if selectedProyek.status === 'berjalan'}
        <div class="mt-2.5 rounded-xl bg-[#FFFBEB] px-3 py-2 text-center text-xs font-bold text-[#B45309]">
          🚧 Sedang dibangun ({selectedProyek.progres}/{selectedProyek.durasiMinggu} minggu)
        </div>
      {:else}
        <div class="mt-2.5 rounded-xl bg-[#ECFDF5] px-3 py-2 text-center text-xs font-bold text-[#166534]">
          ✓ Sudah selesai & aktif memberi bonus wilayah!
        </div>
      {/if}
    </div>
  {:else if selectedBlok}
    <div class="panel-rise fixed bottom-24 left-1/2 z-30 w-[92%] max-w-[360px] -translate-x-1/2 rounded-2xl border-2 border-[#D9CBB3] bg-[#FAF6EE]/95 p-3.5 shadow-2xl backdrop-blur-md">
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="text-[10px] font-extrabold uppercase tracking-wider text-[#2E6B47]">
            Inspeksi Wilayah • {selectedBlok.jumlahKK} KK
          </div>
          <div class="text-sm font-extrabold text-[#2B2623]">{selectedBlok.namaBlok}</div>
        </div>
        <button
          type="button"
          onclick={() => (selectedTarget = null)}
          class="rounded-lg px-1.5 py-0.5 text-xs font-bold text-[#6B5F55] hover:bg-[#EFE5D1]"
        >
          ✕
        </button>
      </div>

      <div class="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
        <div class="rounded-lg bg-white p-1.5">
          <div class="text-[#6B5F55]">Puas</div>
          <div class="font-extrabold text-[#2B2623]">{Math.round(selectedBlok.kepuasan)}</div>
        </div>
        <div class="rounded-lg bg-white p-1.5">
          <div class="text-[#6B5F55]">Aman</div>
          <div class="font-extrabold text-[#2B2623]">{Math.round(selectedBlok.tingkatKeamanan)}</div>
        </div>
        <div class="rounded-lg bg-white p-1.5">
          <div class="text-[#6B5F55]">Bersih</div>
          <div class="font-extrabold text-[#2B2623]">{Math.round(selectedBlok.tingkatKebersihan)}</div>
        </div>
      </div>

      {#if selectedBlokTokoh.length > 0}
        <div class="mt-2 flex flex-wrap gap-1">
          {#each selectedBlokTokoh as tk}
            <span class="rounded-full bg-[#EFE5D1] px-2 py-0.5 text-[10px] font-bold text-[#2B2623]">
              {tk.avatar} {tk.nama}
            </span>
          {/each}
        </div>
      {/if}

      <div class="mt-2.5 flex gap-2">
        {#if selectedBlokKasusCount > 0}
          <button
            type="button"
            onclick={() => {
              selectedTarget = null;
              if (onOpenLaporan) onOpenLaporan();
            }}
            class="flex-1 rounded-xl bg-[#C84B31] py-2 text-xs font-extrabold text-white shadow hover:bg-[#B03E26]"
          >
            ❗ Tangani {selectedBlokKasusCount} Kasus
          </button>
        {/if}
        <button
          type="button"
          onclick={() => {
            const bid = selectedBlok?.id;
            selectedTarget = null;
            if (bid && onSelectBlock) onSelectBlock(bid);
          }}
          class="flex-1 rounded-xl border border-[#C9B99F] bg-white py-2 text-xs font-extrabold text-[#2B2623] hover:bg-[#EFE5D1]"
        >
          👥 Detail Warga
        </button>
      </div>
    </div>
  {/if}

  <!-- Kontrol Zoom & Reset Kamera di pojok kiri bawah -->
  <div class="map-control-dock fixed bottom-24 left-3 z-20 flex flex-col gap-1.5 sm:bottom-6">
    <button
      type="button"
      onclick={() => (zoom = Math.min(1.85, Number((zoom + 0.15).toFixed(2))))}
      class="flex h-9 w-9 items-center justify-center rounded-2xl text-base font-extrabold text-[#2B2623] active:scale-95"
      aria-label="Perbesar Peta"
    >
      +
    </button>
    <button
      type="button"
      onclick={() => (zoom = Math.max(0.65, Number((zoom - 0.15).toFixed(2))))}
      class="flex h-9 w-9 items-center justify-center rounded-2xl text-base font-extrabold text-[#2B2623] active:scale-95"
      aria-label="Perkecil Peta"
    >
      −
    </button>
    <button
      type="button"
      onclick={() => {
        camX = 0;
        camY = 10;
        zoom = 1.12;
      }}
      class="flex h-9 w-9 items-center justify-center rounded-2xl text-sm font-bold text-[#2B2623] active:scale-95"
      title="Reset Kamera"
      aria-label="Reset Kamera"
    >
      ⌖
    </button>
  </div>
</div>
