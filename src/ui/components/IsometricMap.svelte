<script lang="ts">
  import { onMount } from "svelte";
  import { getCalendarByMonth, getCasesContent } from "../../engine";
  import type { Run } from "../../engine";

  export type WaktuSuasana = "siang" | "sore" | "malam";

  let {
    run,
    suasana = "siang",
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
  let camY = $state(40);
  let zoom = $state(0.92);
  let isDragging = $state(false);
  let lastPointer = { x: 0, y: 0 };
  let dragDistance = 0;

  let infoBulan = $derived(getCalendarByMonth(run.bulan));
  const casesPool = getCasesContent();

  const TILE_W = 68;
  const TILE_H = 34;
  const GRID = 26;
  const ROAD_A = 12;
  const ROAD_B = 13;
  const CANAL_START = 21;

  // Bintang statis untuk langit malam
  const STARS = Array.from({ length: 72 }, (_, i) => ({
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
    stroke: string | null = "rgba(43, 38, 35, 0.08)",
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
    outline = "rgba(43, 38, 35, 0.75)",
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
    isNight: boolean,
  ) {
    drawIsoBox(
      ctx,
      gx,
      gy,
      w,
      d,
      h,
      "#B6BEC7",
      "#949EA9",
      "#7B8591",
      "rgba(43,38,35,0.45)",
    );
    // Grid jendela kecil
    const rows = Math.max(2, Math.floor(h / 14));
    const cols = 4;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = isNight && (r * 3 + c * 5 + Math.floor(gx)) % 3 !== 0;
        const p = iso(gx + w, gy + (d * (c + 0.5)) / cols);
        const wy = p.y - 10 - r * 12;
        ctx.fillStyle = lit ? "#FDE047" : "#CBD5E1";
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
    withToren = false,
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
    ctx.fillStyle = "rgba(0,0,0,0.14)";
    ctx.fill();

    drawIsoBox(ctx, gx, gy, w, d, wallH, wallLeft, wallLeft, wallRight);

    // Jendela & pintu
    const winColor = isNight ? "#FDE047" : "#8CC5E3";
    ctx.strokeStyle = "rgba(43,38,35,0.75)";
    ctx.lineWidth = 0.8;

    // Pintu sisi kiri-depan
    const doorP = iso(gx + w * 0.35, gy + d);
    ctx.fillStyle = "#7C4D32";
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

    const drawFace = (
      a: { x: number; y: number },
      b: { x: number; y: number },
      col: string,
    ) => {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - wallH);
      ctx.lineTo(b.x, b.y - wallH);
      ctx.lineTo(apex.x, apexY);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = "rgba(43,38,35,0.75)";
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
      ctx.fillStyle = "#2563EB";
      ctx.beginPath();
      ctx.roundRect(tp.x - 4, tp.y - wallH - 11, 8, 9, 2);
      ctx.fill();
      ctx.strokeStyle = "#1E3A8A";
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
    t: number,
  ) {
    const w = 3.2;
    const d = 2.0;
    const floorH = 22;
    const floors = 3;
    const totalH = floorH * floors;

    // Badan gedung utama
    drawIsoBox(
      ctx,
      gx,
      gy,
      w,
      d,
      totalH,
      "#FAF6EE",
      "#EFE7D6",
      "#DDD0BA",
      "#2B2623",
    );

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
      ctx.fillStyle = isNight ? "#FDE68A" : "#FFF7E0";
      ctx.fill();
      ctx.strokeStyle = "#6B5F55";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Sekat 3 kamar & siluet penghuni/perabot di dalam kamar
      for (let room = 0; room < 3; room++) {
        const u0 = 0.08 + room * 0.28;
        const uMid = u0 + 0.14;
        const rx = rightA.x + dx * uMid;
        const ry = rightA.y + dy * uMid - yBottomOff - 6;

        // Kasur/meja mini
        ctx.fillStyle = room % 2 === 0 ? "#D97706" : "#3B7A57";
        ctx.fillRect(rx - 5, ry - 3, 10, 4);

        // Siluet warga kecil bergerak halus
        const bob = Math.sin(t * 2 + f + room) * 1.2;
        ctx.fillStyle = "#2B2623";
        ctx.beginPath();
        ctx.arc(rx + 2, ry - 8 + bob, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = room === 1 ? "#C84B31" : "#2563EB";
        ctx.fillRect(rx, ry - 6 + bob, 4, 5);

        // Tiang pemisah kamar
        if (room > 0) {
          const sx = rightA.x + dx * u0;
          const sy = rightA.y + dy * u0;
          ctx.beginPath();
          ctx.moveTo(sx, sy - yBottomOff - 2);
          ctx.lineTo(sx, sy - yTopOff);
          ctx.strokeStyle = "#9C8C74";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // Balkon & railing tipis
      ctx.beginPath();
      ctx.moveTo(rightA.x + dx * 0.05, rightA.y + dy * 0.05 - yBottomOff - 6);
      ctx.lineTo(rightA.x + dx * 0.95, rightA.y + dy * 0.95 - yBottomOff - 6);
      ctx.strokeStyle = "#4B5563";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Tangga besi zig-zag di dinding kiri-depan (gx..gx+w, gy+d)
    const leftA = iso(gx, gy + d);
    const leftB = iso(gx + w, gy + d);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.4;
    for (let f = 0; f < floors; f++) {
      const y0 = f * floorH + 2;
      const y1 = (f + 1) * floorH - 2;
      ctx.beginPath();
      ctx.moveTo(
        leftA.x + (leftB.x - leftA.x) * 0.2,
        leftA.y + (leftB.y - leftA.y) * 0.2 - y0,
      );
      ctx.lineTo(
        leftA.x + (leftB.x - leftA.x) * 0.6,
        leftA.y + (leftB.y - leftA.y) * 0.6 - y1,
      );
      ctx.stroke();
    }

    // Toren air biru & unit AC di rooftop
    const topP = iso(gx + 0.8, gy + 0.6);
    ctx.fillStyle = "#2563EB";
    ctx.beginPath();
    ctx.roundRect(topP.x - 5, topP.y - totalH - 12, 10, 11, 3);
    ctx.fill();
    ctx.strokeStyle = "#1E3A8A";
    ctx.stroke();

    const acP = iso(gx + 2.2, gy + 1.1);
    ctx.fillStyle = "#E5E7EB";
    ctx.fillRect(acP.x - 5, acP.y - totalH - 6, 10, 6);
    ctx.strokeStyle = "#6B7280";
    ctx.strokeRect(acP.x - 5, acP.y - totalH - 6, 10, 6);
  }

  /** Lampu Jalan dengan pendar cahaya di malam/sore hari */
  function drawStreetLamp(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    isNight: boolean,
    isSunset: boolean,
  ) {
    const p = iso(gx, gy);
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - 20);
    ctx.lineTo(p.x + 4, p.y - 22);
    ctx.stroke();

    if (isNight || isSunset) {
      const grad = ctx.createRadialGradient(
        p.x + 4,
        p.y - 20,
        1,
        p.x + 4,
        p.y - 6,
        isNight ? 28 : 16,
      );
      grad.addColorStop(0, "rgba(253, 224, 71, 0.75)");
      grad.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x + 4, p.y - 8, isNight ? 28 : 16, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isNight || isSunset ? "#FEF08A" : "#E5E7EB";
    ctx.beginPath();
    ctx.arc(p.x + 4, p.y - 22, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTree(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    scale = 1,
  ) {
    const p = iso(gx, gy);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, 9 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.fill();

    ctx.fillStyle = "#7C5338";
    ctx.fillRect(p.x - 1.8 * scale, p.y - 11 * scale, 3.6 * scale, 11 * scale);

    ctx.beginPath();
    ctx.arc(p.x, p.y - 16 * scale, 9.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = "#3F8F54";
    ctx.fill();
    ctx.strokeStyle = "rgba(43,38,35,0.65)";
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.x - 2.5 * scale, p.y - 18.5 * scale, 5.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = "#63B875";
    ctx.fill();
  }

  function drawBush(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    scale = 1,
  ) {
    const p = iso(gx, gy);
    ctx.beginPath();
    ctx.arc(p.x, p.y - 6 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = "#4DA368";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x - 4 * scale, p.y - 4 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.arc(p.x + 3.5 * scale, p.y - 5 * scale, 3.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = "#6BC586";
    ctx.fill();
  }

  function drawMotorbike(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    color: string,
  ) {
    const p = iso(gx, gy);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(p.x - 3, p.y - 1, 3, 1.6, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + 4, p.y, 3, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1F2937";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x - 3, p.y - 1);
    ctx.lineTo(p.x + 2, p.y - 5);
    ctx.lineTo(p.x + 4, p.y);
    ctx.stroke();
  }

  function drawMasjidKecil(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    isNight: boolean,
  ) {
    drawIsoBox(ctx, gx, gy, 2.4, 1.8, 20, "#F8FAFC", "#E2E8F0", "#CBD5E1");
    const dm = iso(gx + 1.2, gy + 0.9);
    ctx.fillStyle = "#2E6B47";
    ctx.beginPath();
    ctx.arc(dm.x, dm.y - 28, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = isNight ? "#FDE047" : "#BAE6FD";
    const wP = iso(gx + 0.5, gy + 1.8);
    ctx.fillRect(wP.x - 3, wP.y - 16, 5, 6);
  }

  function drawSekolah(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    isNight: boolean,
  ) {
    drawIsoBox(ctx, gx, gy, 3.0, 2.0, 26, "#FEF9C3", "#FDE68A", "#FCD34D");
    drawIsoBox(
      ctx,
      gx + 0.15,
      gy + 0.15,
      2.7,
      1.7,
      4,
      "#FBBF24",
      "#F59E0B",
      "#D97706",
    );
    const flag = iso(gx + 2.6, gy + 0.3);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(flag.x, flag.y - 30);
    ctx.lineTo(flag.x, flag.y - 6);
    ctx.stroke();
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(flag.x, flag.y - 28, 7, 5);
    const winColor = isNight ? "#FEF08A" : "#93C5FD";
    const wp = iso(gx + 1.5, gy + 2.0);
    ctx.fillStyle = winColor;
    ctx.fillRect(wp.x - 5, wp.y - 18, 8, 6);
  }

  function drawPasar(ctx: CanvasRenderingContext2D, gx: number, gy: number) {
    for (let i = 0; i < 4; i++) {
      drawIsoBox(
        ctx,
        gx + i * 0.85,
        gy,
        0.75,
        1.2,
        14,
        "#FAF6EE",
        "#E8DCC6",
        "#D6C8AE",
      );
      drawIsoBox(
        ctx,
        gx + i * 0.85 - 0.02,
        gy + 1.15,
        0.8,
        0.35,
        7,
        i % 2 === 0 ? "#DC2626" : "#F8FAFC",
        "#B91C1C",
        "#E2E8F0",
      );
    }
  }

  function tileTerrain(
    gx: number,
    gy: number,
    t: number,
  ): { fill: string; stroke: string | null } {
    const isRoadX = gx === ROAD_A || gx === ROAD_B;
    const isRoadY = gy === ROAD_A || gy === ROAD_B;
    const isSidewalk =
      !isRoadX &&
      !isRoadY &&
      (gx === ROAD_A - 1 ||
        gx === ROAD_B + 1 ||
        gy === ROAD_A - 1 ||
        gy === ROAD_B + 1) &&
      gx < CANAL_START;
    if (gx >= CANAL_START) {
      const wave =
        Math.sin(t * 2 + gy * 0.9 + gx * 0.4) > 0 ? "#57ACC9" : "#4E9FBE";
      return { fill: wave, stroke: "rgba(255,255,255,0.12)" };
    }
    if (isRoadX || isRoadY) return { fill: "#2D3138", stroke: "#25282E" };
    if (isSidewalk) return { fill: "#D8D3C8", stroke: "rgba(43,38,35,0.12)" };
    if (gx >= 16 && gx <= 19 && gy >= 16 && gy <= 19)
      return { fill: "#7EC86F", stroke: null };
    if (gx >= 1 && gx <= 5 && gy >= 20 && gy <= 24)
      return { fill: "#E8D5B0", stroke: "rgba(120,90,50,0.15)" };
    if (gx <= 5 && gy <= 5)
      return {
        fill: (gx + gy) % 2 === 0 ? "#A8C98A" : "#9BBF7E",
        stroke: null,
      };
    if (gy >= 22 && gx < CANAL_START) return { fill: "#B5D899", stroke: null };
    const checker = (gx + gy) % 2 === 0;
    return {
      fill: checker ? "#9BD47B" : "#92CC72",
      stroke: "rgba(43,38,35,0.08)",
    };
  }

  function drawPillLabel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    bg: string,
    fg = "#FFFFFF",
    borderColor = "rgba(255,255,255,0.9)",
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
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y + 0.5);
  }

  /** Balon kecil status/keluhan warga di atas gedung seperti di Papi Kos */
  function drawStatusChip(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    bg: string,
    fg = "#2B2623",
  ) {
    ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 14;
    const h = 18;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 6);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = "#2B2623";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y + 0.5);
  }

  const BLOCK_ANCHORS: Record<
    string,
    { gx: number; gy: number; color: string; short: string }
  > = {
    blok_depan: { gx: 5.2, gy: 5.4, color: "#2E6B47", short: "BLOK DEPAN" },
    gang_dalam: { gx: 5.4, gy: 17.2, color: "#D97706", short: "GANG DALAM" },
    area_kos: { gx: 17.2, gy: 5.2, color: "#C84B31", short: "AREA KOS" },
    ujung_taman: { gx: 17.4, gy: 17.0, color: "#2563EB", short: "UJUNG TAMAN" },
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
      if (
        canvas.width !== Math.round(rect.width * dpr) ||
        canvas.height !== Math.round(rect.height * dpr)
      ) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const t = (now - startTime) / 1000;
      const isRain = infoBulan.musim === "hujan";
      const isNight = suasana === "malam";
      const isSunset = suasana === "sore";

      // 1. Langit (Siang / Sore / Malam berbintang + Bulan Sabit seperti Papi Kos)
      ctx.save();
      ctx.scale(dpr, dpr);
      const skyGrad = ctx.createLinearGradient(0, 0, 0, rect.height);
      if (isNight) {
        skyGrad.addColorStop(0, "#0F1B33");
        skyGrad.addColorStop(0.55, "#1D2F52");
        skyGrad.addColorStop(1, "#2B4263");
      } else if (isSunset) {
        skyGrad.addColorStop(0, "#4A6FA5");
        skyGrad.addColorStop(0.5, "#E39A72");
        skyGrad.addColorStop(1, "#F6C68E");
      } else {
        skyGrad.addColorStop(0, isRain ? "#7F9EB2" : "#85BDDA");
        skyGrad.addColorStop(1, isRain ? "#B3C7D1" : "#C8E4EF");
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
        ctx.fillStyle = "#FEF3C7";
        ctx.beginPath();
        ctx.arc(mx, my, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#152542";
        ctx.beginPath();
        ctx.arc(mx + 6, my - 4, 15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Awan putih lembut
        ctx.fillStyle = isSunset
          ? "rgba(255, 228, 196, 0.7)"
          : "rgba(255,255,255,0.75)";
        const c1 = ((t * 7) % (rect.width + 200)) - 100;
        ctx.beginPath();
        ctx.ellipse(c1, 84, 46, 15, 0, 0, Math.PI * 2);
        ctx.ellipse(c1 + 22, 78, 28, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        const c2 = ((t * 4.2 + rect.width * 0.55) % (rect.width + 180)) - 90;
        ctx.beginPath();
        ctx.ellipse(c2, 112, 38, 12, 0, 0, Math.PI * 2);
        ctx.ellipse(c2 + 18, 106, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Transformasi kamera
      const originX = rect.width / 2 + camX;
      const originY = rect.height / 2 - 310 * zoom + camY;
      ctx.translate(originX, originY);
      ctx.scale(zoom, zoom);

      // 2. Grid tanah luas (26×26): jalan utama, trotoar, pasar, taman, & kali
      for (let gx = 0; gx < GRID; gx++) {
        for (let gy = 0; gy < GRID; gy++) {
          const ter = tileTerrain(gx, gy, t);
          drawIsoTile(ctx, gx, gy, 1, 1, ter.fill, ter.stroke);
        }
      }

      // Marka jalan & zebra cross di perempatan utama
      ctx.strokeStyle = "#F8FAFC";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 7]);
      let pA = iso(ROAD_B, 0.4);
      let pB = iso(ROAD_B, GRID - 0.6);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
      pA = iso(0.4, ROAD_B);
      pB = iso(CANAL_START - 0.4, ROAD_B);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let z = 0; z < 4; z++) {
        drawIsoTile(
          ctx,
          ROAD_A + 0.15 + z * 0.45,
          ROAD_A - 0.35,
          0.24,
          0.35,
          "#F8FAFC",
          null,
        );
        drawIsoTile(
          ctx,
          ROAD_A - 0.35,
          ROAD_A + 0.15 + z * 0.45,
          0.35,
          0.24,
          "#F8FAFC",
          null,
        );
      }

      // Jembatan & jalur tepi kali (kanan peta)
      drawIsoBox(
        ctx,
        20.6,
        ROAD_A + 0.1,
        3.2,
        2.0,
        7,
        "#CBD5E1",
        "#94A3B8",
        "#64748B",
      );
      drawIsoBox(
        ctx,
        20.7,
        ROAD_A + 0.05,
        3.0,
        0.14,
        12,
        "#FACC15",
        "#EAB308",
        "#CA8A04",
      );
      drawIsoBox(
        ctx,
        20.7,
        ROAD_B + 0.75,
        3.0,
        0.14,
        12,
        "#FACC15",
        "#EAB308",
        "#CA8A04",
      );
      drawIsoTile(
        ctx,
        21.2,
        15.5,
        3.5,
        2.2,
        "#86EFAC",
        "rgba(255,255,255,0.35)",
      );

      // Kawasan RW tetangga (utara-barat) — skyline lebih hidup
      drawBackgroundBlock(ctx, 0.3, 0.3, 2.2, 1.7, 46, isNight);
      drawBackgroundBlock(ctx, 0.4, 2.4, 2.1, 1.6, 50, isNight);
      drawBackgroundBlock(ctx, 2.5, 0.5, 2.0, 1.5, 42, isNight);
      drawBackgroundBlock(ctx, 2.6, 2.8, 1.9, 1.5, 38, isNight);
      drawMasjidKecil(ctx, 0.8, 4.2, isNight);
      drawSekolah(ctx, 6.2, 0.6, isNight);

      // BLOK DEPAN — perumahan lebih rapat
      const depanHouses: [
        number,
        number,
        string,
        string,
        string,
        string,
        boolean,
      ][] = [
        [4.2, 2.4, "#FBF6EB", "#E4D8C1", "#C84B31", "#9E3822", true],
        [6.4, 2.3, "#FFFDF7", "#E8DEC9", "#2E6B47", "#204E33", false],
        [4.0, 4.6, "#F8F0E0", "#E0D2B8", "#D97706", "#B45309", false],
        [6.5, 4.8, "#FAF6EE", "#DFD3BC", "#C84B31", "#9E3822", false],
        [2.6, 3.2, "#F5EFE2", "#DFD3BC", "#2563EB", "#1D4ED8", true],
        [7.8, 6.2, "#FFF7ED", "#FDE8C8", "#2E6B47", "#204E33", false],
      ];
      for (const h of depanHouses) {
        drawHouse(
          ctx,
          h[0],
          h[1],
          1.7,
          1.5,
          20,
          12,
          h[2],
          h[3],
          h[4],
          h[5],
          isNight,
          h[6],
        );
      }
      for (let i = 0; i < 5; i++)
        drawTree(
          ctx,
          3.2 + i * 1.1,
          7.4 + (i % 2) * 0.4,
          0.85 + (i % 3) * 0.08,
        );

      // AREA KOS — cutaway + cluster kos-kosan
      drawCutawayKosUtama(ctx, 16.4, 2.2, isNight, t);
      drawHouse(
        ctx,
        16.8,
        5.4,
        2.4,
        1.7,
        24,
        12,
        "#F5EFE2",
        "#DFD3BC",
        "#B45309",
        "#92400E",
        isNight,
        true,
      );
      drawHouse(
        ctx,
        18.6,
        2.0,
        1.6,
        1.4,
        22,
        11,
        "#FAF6EE",
        "#E5D9C3",
        "#C84B31",
        "#9E3822",
        isNight,
      );
      drawHouse(
        ctx,
        19.2,
        4.8,
        1.5,
        1.4,
        21,
        11,
        "#F8FAFC",
        "#E2E8F0",
        "#2E6B47",
        "#204E33",
        isNight,
        true,
      );
      drawTree(ctx, 19.8, 3.0, 1.0);
      drawTree(ctx, 19.6, 6.8, 0.95);

      // GANG DALAM — kampung, lapangan, warung
      drawIsoTile(ctx, 2.4, 15.6, 2.8, 2.0, "#4D9E65", "#FFFFFF");
      drawHouse(
        ctx,
        5.4,
        15.6,
        2.0,
        1.6,
        19,
        12,
        "#F3E8D2",
        "#DECFAF",
        "#C84B31",
        "#9E3822",
        isNight,
      );
      drawHouse(
        ctx,
        2.6,
        18.0,
        2.1,
        1.6,
        19,
        12,
        "#EFE2C8",
        "#D8C7A8",
        "#2E6B47",
        "#204E33",
        isNight,
        true,
      );
      drawHouse(
        ctx,
        7.4,
        17.8,
        1.8,
        1.5,
        18,
        11,
        "#FEF3C7",
        "#FDE68A",
        "#D97706",
        "#B45309",
        isNight,
      );
      drawIsoBox(ctx, 5.6, 18.0, 2.1, 1.5, 18, "#FAF6EE", "#E5D9C3", "#D1C2A6");
      drawIsoBox(
        ctx,
        5.5,
        19.45,
        2.2,
        0.45,
        8,
        "#DC2626",
        "#B91C1C",
        "#991B1B",
      );
      drawTree(ctx, 8.0, 16.8, 0.95);
      drawBush(ctx, 3.8, 20.2, 1.1);

      // UJUNG TAMAN — kolam, pos ronda, balai warga
      drawIsoTile(ctx, 16.4, 16.2, 1.5, 1.2, "#60A5FA", "#E2E8F0");
      drawHouse(
        ctx,
        18.6,
        16.0,
        1.3,
        1.3,
        16,
        10,
        "#FAF6EE",
        "#E2D5BE",
        "#C84B31",
        "#9E3822",
        isNight,
      );
      drawHouse(
        ctx,
        16.6,
        18.0,
        2.6,
        1.8,
        24,
        12,
        "#FFFFFF",
        "#E5E7EB",
        "#3B7A57",
        "#26593D",
        isNight,
      );
      const domeP = iso(17.9, 18.9);
      ctx.fillStyle = "#2E6B47";
      ctx.beginPath();
      ctx.arc(domeP.x, domeP.y - 38, 8, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = "#14532D";
      ctx.stroke();
      for (let i = 0; i < 6; i++)
        drawTree(
          ctx,
          17.8 + (i % 3) * 0.9,
          19.6 + Math.floor(i / 3) * 1.1,
          0.9 + (i % 2) * 0.1,
        );
      drawBush(ctx, 19.8, 17.2, 1.05);

      // Pasar sore & terminal ojek (selatan)
      drawPasar(ctx, 1.6, 21.0);
      drawIsoBox(ctx, 8.2, 22.4, 2.5, 1.6, 12, "#E5E7EB", "#CBD5E1", "#94A3B8");
      drawPillLabel(
        ctx,
        iso(4.5, 22.2).x,
        iso(4.5, 22.2).y - 18,
        "PASAR PAGI",
        "#B45309",
      );

      // Gapura pintu masuk RT di perempatan
      drawIsoBox(
        ctx,
        10.6,
        10.6,
        0.34,
        0.34,
        30,
        "#FFFFFF",
        "#DC2626",
        "#B91C1C",
      );
      drawIsoBox(
        ctx,
        13.05,
        10.6,
        0.34,
        0.34,
        30,
        "#FFFFFF",
        "#DC2626",
        "#B91C1C",
      );

      // Visual Proyek Selesai di Peta 2D Isometrik (M2)
      const selesaiIds = new Set(
        run.proyek.filter((p) => p.status === "selesai").map((p) => p.id),
      );
      if (selesaiIds.has("proyek_gapura_rt")) {
        const gA = iso(10.76, 10.76);
        const gB = iso(13.2, 10.76);
        ctx.strokeStyle = "#DC2626";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(gA.x, gA.y - 26);
        ctx.lineTo(gB.x, gB.y - 26);
        ctx.stroke();
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (selesaiIds.has("proyek_cctv_perempatan")) {
        const cp = iso(13.15, 13.15);
        ctx.strokeStyle = "#1F2937";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cp.x, cp.y);
        ctx.lineTo(cp.x, cp.y - 26);
        ctx.stroke();
        ctx.fillStyle = Math.floor(t * 3) % 2 === 0 ? "#EF4444" : "#7F1D1D";
        ctx.beginPath();
        ctx.arc(cp.x + 2, cp.y - 26, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (selesaiIds.has("proyek_bank_sampah")) {
        drawIsoBox(
          ctx,
          9.1,
          16.6,
          1.1,
          1.0,
          14,
          "#16A34A",
          "#15803D",
          "#166534",
        );
      }
      if (selesaiIds.has("proyek_wifi_balai")) {
        const wp = iso(17.9, 18.9);
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 1.4;
        for (let r = 1; r <= 2; r++) {
          ctx.beginPath();
          ctx.arc(
            wp.x,
            wp.y - 46,
            r * 5 + ((t * 4) % 4),
            Math.PI * 1.15,
            Math.PI * 1.85,
          );
          ctx.stroke();
        }
      }
      if (selesaiIds.has("proyek_lampu_jalan")) {
        drawStreetLamp(ctx, 7.0, 10.4, isNight, isSunset);
        drawStreetLamp(ctx, 7.0, 13.5, isNight, isSunset);
        drawStreetLamp(ctx, 17.0, 10.4, isNight, isSunset);
      }

      // Lampu jalan di trotoar utama
      const lampSpots: [number, number][] = [
        [11, 4.2],
        [11, 20.5],
        [14.2, 4.8],
        [14.2, 19.8],
        [4.2, 11],
        [19.5, 11],
        [4.2, 14.2],
        [19.5, 14.2],
        [8.0, 21.5],
      ];
      for (const [lx, ly] of lampSpots)
        drawStreetLamp(ctx, lx, ly, isNight, isSunset);

      // 9. Kendaraan & Warga berjalan di trotoar
      const drawCar = (gx: number, gy: number, color: string) => {
        const pos = iso(gx, gy);
        if (isNight) {
          const hl = ctx.createRadialGradient(
            pos.x,
            pos.y - 2,
            1,
            pos.x + 8,
            pos.y + 4,
            18,
          );
          hl.addColorStop(0, "rgba(254, 240, 138, 0.6)");
          hl.addColorStop(1, "rgba(254, 240, 138, 0)");
          ctx.fillStyle = hl;
          ctx.beginPath();
          ctx.arc(pos.x + 4, pos.y + 2, 18, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = color;
        ctx.strokeStyle = "#1F2937";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(pos.x - 8, pos.y - 9, 16, 9, 3);
        ctx.fill();
        ctx.stroke();
        // Kaca mobil
        ctx.fillStyle = "#BAE6FD";
        ctx.fillRect(pos.x - 4, pos.y - 8, 8, 4);
      };

      const roadLen = GRID - 1.2;
      drawCar(ROAD_A + 0.45, (t * 1.5) % roadLen, "#C84B31");
      drawCar(ROAD_B + 0.55, roadLen - ((t * 1.3 + 6) % roadLen), "#2563EB");
      drawCar((t * 1.7 + 2) % (CANAL_START - 1), ROAD_A + 0.45, "#16A34A");
      drawMotorbike(ctx, 11.2, 5 + ((t * 0.9) % 16), "#F97316");
      drawMotorbike(ctx, 14.2, 20 - ((t * 0.75) % 14), "#8B5CF6");

      const walker1 = iso(11.0, 3 + ((t * 0.45) % 18));
      ctx.fillStyle = "#F59E0B";
      ctx.fillRect(walker1.x - 2, walker1.y - 7, 4, 6);
      ctx.fillStyle = "#2B2623";
      ctx.beginPath();
      ctx.arc(walker1.x, walker1.y - 9, 2.2, 0, Math.PI * 2);
      ctx.fill();

      const walker2 = iso(14.2, 22 - ((t * 0.4) % 14));
      ctx.fillStyle = "#EC4899";
      ctx.fillRect(walker2.x - 2, walker2.y - 7, 4, 6);
      ctx.fillStyle = "#2B2623";
      ctx.beginPath();
      ctx.arc(walker2.x, walker2.y - 9, 2.2, 0, Math.PI * 2);
      ctx.fill();

      const walker3 = iso(3 + ((t * 0.35) % 7), 14.2);
      ctx.fillStyle = "#38BDF8";
      ctx.fillRect(walker3.x - 2, walker3.y - 7, 4, 6);
      ctx.fillStyle = "#2B2623";
      ctx.beginPath();
      ctx.arc(walker3.x, walker3.y - 9, 2.2, 0, Math.PI * 2);
      ctx.fill();

      const pPerempatan = iso(ROAD_A + 0.5, ROAD_A + 0.5);
      drawPillLabel(
        ctx,
        pPerempatan.x,
        pPerempatan.y + 4,
        "PEREMPATAN RT 01",
        "#4F46E5",
      );

      const pKali = iso(22.4, 14.2);
      drawPillLabel(ctx, pKali.x, pKali.y, "TEPI KALI & JOGGING", "#0284C7");

      const pRw = iso(2.4, 1.8);
      drawPillLabel(
        ctx,
        pRw.x,
        pRw.y - 52,
        "KAWASAN RW 02",
        "#4B5563",
        "#F9FAFB",
        "#9CA3AF",
      );

      const pSekolah = iso(7.5, 1.2);
      drawPillLabel(ctx, pSekolah.x, pSekolah.y - 34, "SD & MASJID", "#166534");

      // 11. Label 4 Blok, Status Chip, & Pin Kasus Aktif (!)
      const nextHitZones: {
        blokId: string;
        sx: number;
        sy: number;
        r: number;
      }[] = [];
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
          (k) => k.blokTargetId === blok.id && k.status === "menunggu",
        );
        if (kasusBlok) {
          const def = casesPool.find((c) => c.id === kasusBlok.kasusId);
          const bounce = Math.sin(t * 5) * 3;
          const pinY = labelY - 24 + bounce;
          const singkat = def
            ? def.judul.slice(0, 22) + (def.judul.length > 22 ? "…" : "")
            : "Laporan Baru!";
          drawStatusChip(ctx, p.x, pinY, `❗ ${singkat}`, "#FEF08A", "#7C2D12");
        }
      }
      hitZones = nextHitZones;

      ctx.restore();

      // 12. Overlay Hujan / Nuansa Malam Ringan
      if (isRain) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.strokeStyle = "rgba(224, 242, 254, 0.42)";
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
    camX = Math.max(-520, Math.min(520, camX + dx));
    camY = Math.max(-380, Math.min(380, camY + dy));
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
            (k) => k.blokTargetId === hz.blokId && k.status === "menunggu",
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
    zoom = Math.max(0.55, Math.min(1.85, Number((zoom + delta).toFixed(2))));
  }
</script>

<div class="relative h-full w-full select-none overflow-hidden">
  <div
    class="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_42%,rgba(15,23,42,0.28)_100%)]"
    aria-hidden="true"
  ></div>

  <aside
    class="pointer-events-none absolute right-3 top-[4.75rem] z-20 hidden max-w-[148px] rounded-2xl border-2 border-[#D9CBB3]/80 bg-white/90 px-2.5 py-2 text-[10px] font-semibold text-[#5C534B] shadow-lg backdrop-blur-md sm:block"
  >
    <div class="font-extrabold uppercase tracking-wide text-[#C84B31]">
      Legenda Peta
    </div>
    <ul class="mt-1 space-y-0.5 leading-snug">
      <li><span class="text-[#2E6B47]">■</span> Blok warga (klik label)</li>
      <li><span class="text-[#4F46E5]">■</span> Perempatan & jalan utama</li>
      <li><span class="text-[#0284C7]">■</span> Tepi kali & trotoar</li>
      <li><span class="text-[#B45309]">■</span> Pasar & aktivitas warga</li>
    </ul>
    <div
      class="mt-1.5 border-t border-[#E2D5BE] pt-1 text-[9px] text-[#6B5F55]"
    >
      Geser peta • pinch/zoom • tombol +/−
    </div>
  </aside>

  <canvas
    bind:this={canvasEl}
    onpointerdown={handlePointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onwheel={handleWheel}
    class="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
  ></canvas>

  <!-- Kontrol Zoom & Reset Kamera di pojok kiri bawah -->
  <div
    class="map-control-dock fixed bottom-24 left-3 z-20 flex flex-col gap-1.5 sm:bottom-6"
  >
    <button
      type="button"
      onclick={() => (zoom = Math.min(1.85, Number((zoom + 0.15).toFixed(2))))}
      class="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#D9CBB3] bg-white/95 text-base font-extrabold text-[#2B2623] shadow-md hover:bg-[#FAF6EE] active:scale-95"
      aria-label="Perbesar Peta"
    >
      +
    </button>
    <button
      type="button"
      onclick={() => (zoom = Math.max(0.55, Number((zoom - 0.15).toFixed(2))))}
      class="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#D9CBB3] bg-white/95 text-base font-extrabold text-[#2B2623] shadow-md hover:bg-[#FAF6EE] active:scale-95"
      aria-label="Perkecil Peta"
    >
      −
    </button>
    <button
      type="button"
      onclick={() => {
        camX = 0;
        camY = 40;
        zoom = 0.92;
      }}
      class="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#D9CBB3] bg-white/95 text-sm font-bold text-[#2B2623] shadow-md hover:bg-[#FAF6EE] active:scale-95"
      title="Reset Kamera"
      aria-label="Reset Kamera"
    >
      ⌖
    </button>
  </div>
</div>
