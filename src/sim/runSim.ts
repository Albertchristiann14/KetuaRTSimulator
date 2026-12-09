import { BotType, playBotRun } from './bots';

const JUMLAH_SEED = 1000;
const BOTS: BotType[] = ['abaikan-semua', 'acak', 'rakus-hemat'];

function formatRp(n: number): string {
  return `Rp${Math.round(n).toLocaleString('id-ID')}`;
}

function runSimulation() {
  console.log(`\n=== SIMULASI HEADLESS KETUA RT SIMULATOR (${JUMLAH_SEED} SEED × ${BOTS.length} BOT) ===\n`);

  for (const bot of BOTS) {
    let menangCount = 0;
    let suapCount = 0;
    let totalTickMs = 0;
    const sumKasBulan = new Array<number>(12).fill(0);
    const distribusiGelar: Record<string, number> = {};
    const totalDiabaikan: Record<string, number> = {};

    for (let i = 1; i <= JUMLAH_SEED; i++) {
      const m = playBotRun(`sim-seed-${i}`, bot);
      if (m.menang) menangCount += 1;
      if (m.terimaSuap) suapCount += 1;
      totalTickMs += m.totalTickMs;

      m.kasPerBulan.forEach((k, idx) => {
        sumKasBulan[idx] += k;
      });
      distribusiGelar[m.gelarNama] = (distribusiGelar[m.gelarNama] ?? 0) + 1;

      for (const [kId, cnt] of Object.entries(m.kasusDiabaikan)) {
        totalDiabaikan[kId] = (totalDiabaikan[kId] ?? 0) + cnt;
      }
    }

    const winRate = ((menangCount / JUMLAH_SEED) * 100).toFixed(1);
    const suapRate = ((suapCount / JUMLAH_SEED) * 100).toFixed(1);
    const avgMsPerWeek = (totalTickMs / (JUMLAH_SEED * 48)).toFixed(4);

    const topDiabaikan = Object.entries(totalDiabaikan)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, cnt]) => `${id} (${cnt}x)`)
      .join(', ');

    console.log(`--- Bot: ${bot.toUpperCase()} ---`);
    console.log(`Menang Pemilihan   : ${winRate}% (${menangCount}/${JUMLAH_SEED})`);
    console.log(`Menerima Suap      : ${suapRate}%`);
    console.log(`Kecepatan Tick/Mgg : ${avgMsPerWeek} ms (target < 50 ms)`);
    console.log(
      `Kas Rata-rata/Bln  : Bln1 ${formatRp(sumKasBulan[0] / JUMLAH_SEED)} | Bln6 ${formatRp(sumKasBulan[5] / JUMLAH_SEED)} | Bln12 ${formatRp(sumKasBulan[11] / JUMLAH_SEED)}`
    );
    console.log(`Distribusi Gelar   : ${JSON.stringify(distribusiGelar)}`);
    console.log(`Sering Diabaikan   : ${topDiabaikan || '-'}\n`);
  }
}

runSimulation();
