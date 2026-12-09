import { z } from 'zod';
import archetypesRaw from '../content/archetypes.json';
import backgroundsRaw from '../content/backgrounds.json';
import bigEventsRaw from '../content/bigEvents.json';
import calendarRaw from '../content/calendar.json';
import casesRaw from '../content/cases.json';
import projectsRaw from '../content/projects.json';
import titlesRaw from '../content/titles.json';
import waTemplatesRaw from '../content/waTemplates.json';
import { BlokWargaSchema, FaksiSchema, Kasus, KasusSchema, KategoriKasusSchema, Proyek, ProyekSchema } from './schemas';

export const ArketipeItemSchema = z.object({
  arketipe: z.string(),
  peranSosial: z.string(),
  faksiId: z.string(),
  avatar: z.string(),
  poolNama: z.array(z.string()).min(1),
});

export const ArchetypesContentSchema = z.object({
  blokTemplate: z.array(BlokWargaSchema).min(3).max(4),
  faksiTemplate: z.array(FaksiSchema).length(3),
  arketipeTokoh: z.array(ArketipeItemSchema).length(10),
  proyekDummy: z.array(ProyekSchema),
});

export const CalendarMonthSchema = z.object({
  bulan: z.number().int().min(1).max(12),
  namaBulan: z.string(),
  musim: z.enum(['hujan', 'kemarau']),
  eventMusiman: z.string(),
  agendaRutin: z.string(),
  tagMusim: z.array(z.string()),
});

export const TitleDefSchema = z.object({
  id: z.string(),
  nama: z.string(),
  deskripsi: z.string(),
  menangWajib: z.boolean(),
});

export type ArchetypesContent = z.infer<typeof ArchetypesContentSchema>;
export type CalendarMonth = z.infer<typeof CalendarMonthSchema>;
export type TitleDef = z.infer<typeof TitleDefSchema>;

export const WaTemplatesSchema = z.object({
  keluhan: z.array(z.string()).min(1),
  hoaks: z.array(z.string()).min(1),
  gosip: z.array(z.string()).min(1),
  pujian: z.array(z.string()).min(1),
  sindiranLawan: z.array(z.string()).min(1),
});

export type WaTemplates = z.infer<typeof WaTemplatesSchema>;

export const BackgroundDefSchema = z.object({
  id: z.string(),
  nama: z.string(),
  deskripsi: z.string(),
  perk: z.string(),
  bonusKas: z.number(),
  bonusKepercayaan: z.number(),
  bonusEnergiMaks: z.number().int(),
  faksiBonus: z.record(z.string(), z.number()),
  kategoriBonus: z.array(KategoriKasusSchema),
  bonusSuksesKategori: z.number(),
  bonusKasBulanan: z.number(),
});
export type BackgroundDef = z.infer<typeof BackgroundDefSchema>;

export const BigEventDefSchema = z.object({
  id: z.string(),
  nama: z.string(),
  bulanTarget: z.number().int().min(1).max(12),
  mingguTarget: z.number().int().min(1).max(4),
  deskripsi: z.string(),
  proyekMitigasi: z.array(z.string()),
  dampakDasar: z.object({
    kas: z.number(),
    kepercayaan: z.number(),
    reputasiRW: z.number(),
    kebersihanBlok: z.number().optional(),
    keamananBlok: z.number().optional(),
    kepuasanBlok: z.number().optional(),
  }),
});
export type BigEventDef = z.infer<typeof BigEventDefSchema>;

let cachedArchetypes: ArchetypesContent | null = null;
let cachedCalendar: CalendarMonth[] | null = null;
let cachedTitles: TitleDef[] | null = null;
let cachedCases: Kasus[] | null = null;
let cachedProjects: Proyek[] | null = null;
let cachedWaTemplates: WaTemplates | null = null;
let cachedBackgrounds: BackgroundDef[] | null = null;
let cachedBigEvents: BigEventDef[] | null = null;

export function getBackgroundsContent(): BackgroundDef[] {
  if (!cachedBackgrounds) {
    cachedBackgrounds = z.array(BackgroundDefSchema).length(4).parse(backgroundsRaw);
  }
  return cachedBackgrounds;
}

export function getBigEventsContent(): BigEventDef[] {
  if (!cachedBigEvents) {
    cachedBigEvents = z.array(BigEventDefSchema).min(3).max(4).parse(bigEventsRaw);
  }
  return cachedBigEvents;
}

export function getProjectsContent(): Proyek[] {
  if (!cachedProjects) {
    cachedProjects = z.array(ProyekSchema).min(20).parse(projectsRaw);
  }
  return cachedProjects;
}

export function getWaTemplatesContent(): WaTemplates {
  if (!cachedWaTemplates) {
    cachedWaTemplates = WaTemplatesSchema.parse(waTemplatesRaw);
  }
  return cachedWaTemplates;
}

export function getCasesContent(): Kasus[] {
  if (!cachedCases) {
    cachedCases = z.array(KasusSchema).min(120).parse(casesRaw);
  }
  return cachedCases;
}

export function getArchetypesContent(): ArchetypesContent {
  if (!cachedArchetypes) {
    cachedArchetypes = ArchetypesContentSchema.parse(archetypesRaw);
  }
  return cachedArchetypes;
}

export function getCalendarContent(): CalendarMonth[] {
  if (!cachedCalendar) {
    cachedCalendar = z.array(CalendarMonthSchema).length(12).parse(calendarRaw);
  }
  return cachedCalendar;
}

export function getTitlesContent(): TitleDef[] {
  if (!cachedTitles) {
    cachedTitles = z.array(TitleDefSchema).min(25).parse(titlesRaw);
  }
  return cachedTitles;
}

export function getCalendarByMonth(bulan: number): CalendarMonth {
  const cal = getCalendarContent();
  const found = cal.find((c) => c.bulan === bulan);
  if (!found) {
    throw new Error(`Bulan kalender tidak ditemukan: ${bulan}`);
  }
  return found;
}
