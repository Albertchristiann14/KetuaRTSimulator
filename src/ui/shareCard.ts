import type { HasilPemilihan, Run } from '../engine';

export function ambilMomenPalingAbsurd(run: Run): string {
  if (run.terkenaAudit) {
    return 'Pembukuan ganda terbongkar saat Audit Mendadak RW!';
  }
  if (run.utangPolitik.length > 0) {
    const u = run.utangPolitik[0];
    return `Terima dana taktis Rp${u.nominalKas.toLocaleString('id-ID')} dari ${u.pemberi}`;
  }
  if (run.jumlahHoaksDibiarkan >= 2) {
    return `Grup WA geger gara-gara ${run.jumlahHoaksDibiarkan} hoaks dibiarkan menyebar`;
  }
  if (run.riwayatKeputusan.length > 0) {
    const contoh = run.riwayatKeputusan[run.riwayatKeputusan.length - 1];
    return `Mgg ${contoh.minggu}: "${contoh.labelOpsi}" (${contoh.judulKasus})`;
  }
  return 'Menuntaskan 48 minggu penuh drama tetangga RT 01!';
}

export function renderShareCardBlob(run: Run, hasil: HasilPemilihan): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return Promise.reject(new Error('Canvas 2D tidak tersedia.'));
  }

  // Latar kertas buku catatan hangat
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, 720, 900);

  // Garis buku catatan tipis
  ctx.strokeStyle = 'rgba(200, 180, 148, 0.28)';
  ctx.lineWidth = 1;
  for (let y = 72; y < 860; y += 36) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(688, y);
    ctx.stroke();
  }

  // Bingkai luar bergaya kartu resmi
  ctx.strokeStyle = '#C9B99F';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 680, 860);

  // Header kartu
  ctx.fillStyle = '#C84B31';
  ctx.fillRect(40, 40, 640, 84);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('KETUA RT SIMULATOR', 64, 82);
  ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('RT 01 JAYA • LAPORAN AKHIR PERIODE (48 MINGGU)', 64, 108);

  // Stempel Menang / Kalah
  ctx.save();
  ctx.translate(585, 195);
  ctx.rotate(-0.08);
  ctx.strokeStyle = hasil.menang ? '#3B7A57' : '#C84B31';
  ctx.lineWidth = 4;
  ctx.strokeRect(-86, -26, 172, 52);
  ctx.fillStyle = hasil.menang ? '#3B7A57' : '#C84B31';
  ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(hasil.menang ? 'TERPILIH LAGI' : 'KALAH', 0, 8);
  ctx.restore();

  // Perolehan Suara & Gaya Kepemimpinan
  ctx.fillStyle = hasil.menang ? '#2E6B47' : '#B91C1C';
  ctx.font = '900 72px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${hasil.suaraPemain}%`, 48, 225);

  ctx.fillStyle = '#5C534B';
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Gaya Kepemimpinan: ${hasil.gayaDominan.toUpperCase()}`, 48, 260);

  // Kotak Gelar Akhir
  ctx.fillStyle = '#F4EAD5';
  ctx.fillRect(48, 290, 624, 150);
  ctx.strokeStyle = '#D9CBB3';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 290, 624, 150);

  ctx.fillStyle = '#C84B31';
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('GELAR KEPEMIMPINAN', 72, 326);

  ctx.fillStyle = '#2B2623';
  ctx.font = '900 32px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(hasil.gelarNama, 72, 370);

  ctx.fillStyle = '#5C534B';
  ctx.font = '500 16px "Segoe UI", system-ui, sans-serif';
  const descWords = hasil.gelarDeskripsi.split(' ');
  let line = '';
  let dy = 402;
  for (const w of descWords) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 576) {
      ctx.fillText(line, 72, dy);
      line = w;
      dy += 22;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 72, dy);

  // 4 Statistik Utama
  const proyekSelesai = run.proyek.filter((p) => p.status === 'selesai').length;
  const stats = [
    { label: 'Kas Akhir', val: `Rp${run.kas.toLocaleString('id-ID')}` },
    { label: 'Kepercayaan Warga', val: `${Math.round(run.kepercayaan)} / 100` },
    { label: 'Reputasi RW', val: `${Math.round(run.reputasiRW)} / 100` },
    { label: 'Proyek Selesai', val: `${proyekSelesai} / ${run.proyek.length}` },
  ];

  stats.forEach((st, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = 48 + col * 320;
    const sy = 468 + row * 104;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(sx, sy, 304, 86);
    ctx.strokeStyle = '#E2D5BE';
    ctx.strokeRect(sx, sy, 304, 86);

    ctx.fillStyle = '#6B5F55';
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(st.label, sx + 18, sy + 30);

    ctx.fillStyle = '#2B2623';
    ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(st.val, sx + 18, sy + 64);
  });

  // 1 Momen Paling Absurd
  ctx.fillStyle = '#FFFBEB';
  ctx.fillRect(48, 692, 624, 108);
  ctx.strokeStyle = '#F59E0B';
  ctx.strokeRect(48, 692, 624, 108);

  ctx.fillStyle = '#B45309';
  ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('MOMEN PALING ABSURD', 68, 724);

  ctx.fillStyle = '#2B2623';
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  const momen = ambilMomenPalingAbsurd(run);
  ctx.fillText(momen.length > 62 ? `${momen.slice(0, 59)}...` : momen, 68, 764);

  // Lencana Bantuan Dana jika ada (PRD 7.9)
  if (run.bertandaBantuanDana) {
    ctx.fillStyle = '#FEF2F2';
    ctx.fillRect(48, 816, 220, 34);
    ctx.strokeStyle = '#C84B31';
    ctx.strokeRect(48, 816, 220, 34);
    ctx.fillStyle = '#C84B31';
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('LENCANA: BANTUAN DANA', 62, 838);
  }

  // Footer Seed
  ctx.fillStyle = '#6B5F55';
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Seed: ${run.seed} • Ketua RT Simulator`, 420, 842);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal mengekspor gambar PNG.'));
    }, 'image/png');
  });
}

export async function downloadShareCardPng(run: Run, hasil: HasilPemilihan): Promise<void> {
  const blob = await renderShareCardBlob(run, hasil);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ketua-rt-${run.seed}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
