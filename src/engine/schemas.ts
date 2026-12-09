import { z } from 'zod';

export const VERSI_SKEMA_SAAT_INI = 3;

export const KategoriKasusSchema = z.enum([
  'sosial',
  'keamanan',
  'lingkungan',
  'administrasi',
  'kesehatan',
  'budaya_agama',
]);
export type KategoriKasus = z.infer<typeof KategoriKasusSchema>;

export const TraitTokohSchema = z.enum([
  'sabar',
  'pemarah',
  'pelit',
  'kepo',
  'cari_muka',
]);
export type TraitTokoh = z.infer<typeof TraitTokohSchema>;

export const TipeRelasiSchema = z.enum(['akrab', 'rival', 'kerabat', 'utang']);
export type TipeRelasi = z.infer<typeof TipeRelasiSchema>;

export const GayaKeySchema = z.enum([
  'bijak',
  'populis',
  'tegas',
  'oportunis',
  'idealis',
]);
export type GayaKey = z.infer<typeof GayaKeySchema>;

export const SkorGayaSchema = z.object({
  bijak: z.number(),
  populis: z.number(),
  tegas: z.number(),
  oportunis: z.number(),
  idealis: z.number(),
});
export type SkorGaya = z.infer<typeof SkorGayaSchema>;

export const BlokWargaSchema = z.object({
  id: z.string(),
  namaBlok: z.string(),
  jumlahKK: z.number().int().positive(),
  rataEkonomi: z.number().min(0).max(100),
  kepatuhanIuran: z.number().min(0).max(100),
  tingkatKeamanan: z.number().min(0).max(100),
  tingkatKebersihan: z.number().min(0).max(100),
  kepuasan: z.number().min(0).max(100),
});
export type BlokWarga = z.infer<typeof BlokWargaSchema>;

export const TokohKunciSchema = z.object({
  id: z.string(),
  nama: z.string(),
  arketipe: z.string(),
  blokId: z.string(),
  faksiId: z.string(),
  traits: z.array(TraitTokohSchema).min(1),
  loyalitas: z.number().min(0).max(100),
  mood: z.number().min(0).max(100),
  peranSosial: z.string(),
  memori: z.array(z.string()),
  isLawanPolitik: z.boolean(),
  avatar: z.string().default('🧑'),
});
export type TokohKunci = z.infer<typeof TokohKunciSchema>;

export const RelasiSchema = z.object({
  tokohA: z.string(),
  tokohB: z.string(),
  tipe: TipeRelasiSchema,
  kekuatan: z.number().min(1).max(100),
});
export type Relasi = z.infer<typeof RelasiSchema>;

export const DampakOpsiSchema = z.object({
  kas: z.number().default(0),
  kepercayaan: z.number().default(0),
  reputasiRW: z.number().default(0),
  kepuasanBlok: z.number().default(0),
  keamananBlok: z.number().default(0),
  kebersihanBlok: z.number().default(0),
  loyalitasTokoh: z.number().default(0),
  faksiDelta: z.record(z.string(), z.number()).default({}),
  tagMemori: z.string().optional(),
  gaya: GayaKeySchema.optional(),
  gayaPoin: z.number().default(2),
});
export type DampakOpsi = z.infer<typeof DampakOpsiSchema>;

export const OpsiKasusSchema = z.object({
  id: z.string(),
  label: z.string(),
  deskripsi: z.string().optional(),
  biayaEnergi: z.number().int().min(0).max(5),
  biayaKas: z.number().int().min(0).default(0),
  dasarPeluangSukses: z.number().min(0).max(1).default(1),
  adalahTunda: z.boolean().default(false),
  adalahSuap: z.boolean().default(false),
  dampakSukses: DampakOpsiSchema,
  dampakGagal: DampakOpsiSchema.optional(),
  labelSuap: z
    .object({
      pemberi: z.string(),
      nominalKas: z.number().int().positive(),
      tundaMinggu: z.number().int().min(2).max(16),
      tuntutan: z.string(),
    })
    .optional(),
});
export type OpsiKasus = z.infer<typeof OpsiKasusSchema>;

export const SyaratKondisiKasusSchema = z.object({
  musim: z.enum(['hujan', 'kemarau']).optional(),
  bulanMin: z.number().int().min(1).max(12).optional(),
  bulanMax: z.number().int().min(1).max(12).optional(),
  kasMaks: z.number().optional(),
  kepercayaanMaks: z.number().optional(),
  wajibTagMemori: z.string().optional(),
  hanyaEskalasi: z.boolean().default(false),
  mingguPertamaSaja: z.boolean().default(false),
});
export type SyaratKondisiKasus = z.infer<typeof SyaratKondisiKasusSchema>;

export const KasusSchema = z.object({
  id: z.string(),
  judul: z.string(),
  deskripsi: z.string(),
  kategori: KategoriKasusSchema,
  tags: z.array(z.string()),
  syaratKondisi: SyaratKondisiKasusSchema.default({}),
  tokohTerlibat: z.array(z.string()),
  keparahan: z.number().int().min(1).max(5),
  biayaEnergi: z.number().int().min(0).max(5),
  opsi: z.array(OpsiKasusSchema).min(3).max(4),
  eskalasiJikaDiabaikan: z
    .object({
      idKasusLanjutan: z.string(),
      tundaMinggu: z.number().int().min(2).max(6),
      deskripsiSingkat: z.string(),
    })
    .nullable()
    .default(null),
});
export type Kasus = z.infer<typeof KasusSchema>;

export const KasusAktifSchema = z.object({
  kasusId: z.string(),
  blokTargetId: z.string(),
  tokohUtamaId: z.string(),
  status: z.enum(['menunggu', 'selesai', 'ditunda']),
  opsiDipilihId: z.string().nullable().default(null),
  sukses: z.boolean().nullable().default(null),
});
export type KasusAktif = z.infer<typeof KasusAktifSchema>;

export const UtangPolitikSchema = z.object({
  id: z.string(),
  pemberi: z.string(),
  nominalKas: z.number(),
  mingguDiterima: z.number().int(),
  mingguJatuhTempo: z.number().int(),
  tuntutan: z.string(),
  status: z.enum(['aktif', 'dipenuhi', 'ditolak']),
});
export type UtangPolitik = z.infer<typeof UtangPolitikSchema>;

export const KonsekuensiTertundaSchema = z.object({
  id: z.string(),
  mingguEksekusi: z.number().int(),
  sumberKasusId: z.string(),
  tipe: z.enum(['eskalasi_kasus', 'tagihan_suap', 'efek_proyek', 'audit_rw']),
  payload: z.object({
    judul: z.string(),
    deskripsi: z.string(),
    idKasusLanjutan: z.string().optional(),
    blokTargetId: z.string().optional(),
    utangPolitikId: z.string().optional(),
    deltaKas: z.number().optional(),
    deltaKepercayaan: z.number().optional(),
    deltaReputasiRW: z.number().optional(),
    deltaKepuasanBlok: z.number().optional(),
  }),
});
export type KonsekuensiTertunda = z.infer<typeof KonsekuensiTertundaSchema>;

export const EfekProyekSchema = z.object({
  kepercayaan: z.number().default(0),
  reputasiRW: z.number().default(0),
  kepuasanBlok: z.number().default(0),
  keamananBlok: z.number().default(0),
  kebersihanBlok: z.number().default(0),
  bonusSukses: z.number().default(0),
  kasBulanan: z.number().default(0),
  kurangiRisikoHujan: z.boolean().default(false),
  kurangiRisikoMaling: z.boolean().default(false),
});
export type EfekProyek = z.infer<typeof EfekProyekSchema>;

export const ProyekSchema = z.object({
  id: z.string(),
  kategori: z.enum(['keamanan', 'lingkungan', 'sosial', 'infrastruktur']),
  nama: z.string(),
  biayaKas: z.number().int().nonnegative(),
  biayaEnergi: z.number().int().min(0).max(5).default(1),
  durasiMinggu: z.number().int().positive(),
  syarat: z.string(),
  minReputasiRW: z.number().int().min(0).max(100).optional(),
  status: z.enum(['tersedia', 'berjalan', 'selesai', 'segera_hadir_m2']),
  efekPasif: z.string(),
  progres: z.number().int().nonnegative().default(0),
  efek: EfekProyekSchema.optional(),
});
export type Proyek = z.infer<typeof ProyekSchema>;

export const FaksiSchema = z.object({
  id: z.string(),
  nama: z.string(),
  dukungan: z.number().min(0).max(100),
  agendaUtama: z.string(),
});
export type Faksi = z.infer<typeof FaksiSchema>;

export const PesanWASchema = z.object({
  id: z.string(),
  minggu: z.number().int(),
  pengirimId: z.string(),
  namaPengirim: z.string(),
  tipe: z.enum(['keluhan', 'gosip', 'hoaks', 'pujian', 'pengumuman']),
  teks: z.string(),
  statusRespon: z.enum(['belum', 'diklarifikasi', 'disindir', 'dibiarkan', 'info']),
  hoaksAktif: z.boolean().default(false),
});
export type PesanWA = z.infer<typeof PesanWASchema>;

export const RiwayatKeputusanSchema = z.object({
  minggu: z.number().int(),
  kasusId: z.string(),
  judulKasus: z.string(),
  opsiId: z.string(),
  labelOpsi: z.string(),
  sukses: z.boolean(),
});
export type RiwayatKeputusan = z.infer<typeof RiwayatKeputusanSchema>;

export const AlasanPerubahanSchema = z.object({
  sumberDaya: z.enum(['kas', 'kepercayaan', 'energi', 'reputasiRW', 'faksi', 'blok']),
  delta: z.number(),
  alasan: z.string(),
});
export type AlasanPerubahan = z.infer<typeof AlasanPerubahanSchema>;

export const RingkasanMingguSchema = z.object({
  mingguKe: z.number().int(),
  bulan: z.number().int(),
  minggu: z.number().int(),
  perubahan: z.array(AlasanPerubahanSchema),
  catatan: z.array(z.string()),
  agendaBulanan: z.string().nullable().default(null),
});
export type RingkasanMinggu = z.infer<typeof RingkasanMingguSchema>;

export const HasilPemilihanSchema = z.object({
  suaraPemain: z.number(),
  menang: z.boolean(),
  kepuasanBlok: z.number(),
  rataDukunganFaksi: z.number(),
  pengaruhTokohKunci: z.number(),
  penaltiSkandalLawan: z.number(),
  bonusIntegritas: z.number().default(0),
  gelarId: z.string(),
  gelarNama: z.string(),
  gelarDeskripsi: z.string(),
  gayaDominan: GayaKeySchema,
});
export type HasilPemilihan = z.infer<typeof HasilPemilihanSchema>;

export const RiwayatJabatanSchema = z.object({
  jabatan: z.string(),
  periode: z.number().int(),
  menang: z.boolean(),
  gelarId: z.string(),
});
export type RiwayatJabatan = z.infer<typeof RiwayatJabatanSchema>;

export const DanaBantuanSchema = z.object({
  saldo: z.number().nonnegative(),
  jumlahPembelian: z.number().int().nonnegative(),
  mingguPembelianTerakhir: z.number().int().nullable(),
});
export type DanaBantuan = z.infer<typeof DanaBantuanSchema>;

export const RunSchema = z.object({
  seed: z.string(),
  rngState: z.number(),
  versiSkema: z.number().int().positive(),
  tipeRT: z.string(),
  latarPemain: z.string(),
  bulan: z.number().int().min(1).max(12),
  minggu: z.number().int().min(1).max(4),
  mingguKe: z.number().int().min(1).max(49),
  kas: z.number(),
  kepercayaan: z.number().min(0).max(100),
  energi: z.number().int().min(0).max(10),
  energiMaks: z.number().int().min(1).max(10),
  reputasiRW: z.number().min(0).max(100),
  skorGaya: SkorGayaSchema,
  utangPolitik: z.array(UtangPolitikSchema),
  antreanKonsekuensi: z.array(KonsekuensiTertundaSchema),
  riwayatKeputusan: z.array(RiwayatKeputusanSchema),
  // Field cadangan PRD 10.1 untuk Update 1.1 & 2.0
  jabatan: z.string(),
  wilayahId: z.string(),
  riwayatJabatan: z.array(RiwayatJabatanSchema),
  danaBantuan: DanaBantuanSchema,
  bertandaBantuanDana: z.boolean(),
  // Koleksi simulasi aktif
  blokWarga: z.array(BlokWargaSchema),
  tokohKunci: z.array(TokohKunciSchema),
  relasi: z.array(RelasiSchema),
  faksi: z.array(FaksiSchema),
  kasusAktif: z.array(KasusAktifSchema),
  kasusSelesaiIds: z.array(z.string()),
  pesanWA: z.array(PesanWASchema),
  aksiWATersisa: z.number().int().min(0).max(2),
  proyek: z.array(ProyekSchema),
  tagihanSuapMenunggu: z.array(z.string()).default([]),
  jumlahHoaksDibiarkan: z.number().int().nonnegative().default(0),
  jumlahPenggelapan: z.number().int().nonnegative().default(0),
  terkenaAudit: z.boolean().default(false),
  jumlahKasusDiabaikan: z.number().int().nonnegative().default(0),
  eventBesarSelesai: z.array(z.string()).default([]),
  ringkasanTerakhir: RingkasanMingguSchema.nullable(),
  hasilPemilihan: HasilPemilihanSchema.nullable(),
  selesai: z.boolean(),
});
export type Run = z.infer<typeof RunSchema>;
