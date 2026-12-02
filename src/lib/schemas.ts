import { z } from "zod";
import { normalizePhone } from "./phone";
export const locales = ["ka", "hy", "ru", "en"] as const;
export const localeSchema = z.enum(locales);
export const phoneSchema = z
  .string()
  .max(40)
  .transform((v, ctx) => {
    const phone = normalizePhone(v);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "badPhone" });
      return z.NEVER;
    }
    return phone;
  });
// Students sign up with a phone number and a simple password; no SMS by owner decision.
export const passwordSchema = z.string().min(6).max(128);
export const registerSchema = z
  .object({
    phone: phoneSchema,
    password: passwordSchema,
    name: z.string().trim().min(2).max(100),
    gender: z.enum(["m", "f"]).optional().catch(undefined),
    birth_year: z.coerce
      .number()
      .int()
      .min(1930)
      .max(new Date().getFullYear())
      .optional()
      .catch(undefined),
    locale: localeSchema,
    /** Personal number: 11 digits for Georgian citizens; a passport number (5-20 letters/digits) for foreigners. */
    personal_id: z.string("badPersonalId").trim().max(30),
    foreign: z.union([z.boolean(), z.literal("on")]).optional(),
  })
  .superRefine((v, ctx) => {
    const foreign = v.foreign === true || v.foreign === "on";
    const ok = foreign
      ? /^[A-Za-z0-9]{5,20}$/.test(v.personal_id)
      : /^\d{11}$/.test(v.personal_id);
    if (!ok)
      ctx.addIssue({
        code: "custom",
        path: ["personal_id"],
        message: "badPersonalId",
      });
  });
const personalIdOk = (id: string, foreign: boolean) =>
  foreign ? /^[A-Za-z0-9]{5,20}$/.test(id) : /^\d{11}$/.test(id);
/** A student created or completed by the office on his behalf (the personal number may come later). */
export const officeStudentSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    phone: phoneSchema,
    gender: z.enum(["m", "f"]).optional().catch(undefined),
    birth_year: z.coerce
      .number()
      .int()
      .min(1930)
      .max(new Date().getFullYear())
      .optional()
      .catch(undefined),
    personal_id: z.string().trim().max(30).optional(),
    /** The driving instructor the student is assigned to (optional). */
    instructor_id: z.string().max(80).optional(),
    foreign: z.union([z.boolean(), z.literal("on")]).optional(),
  })
  .superRefine((v, ctx) => {
    if (
      v.personal_id &&
      !personalIdOk(v.personal_id, v.foreign === true || v.foreign === "on")
    )
      ctx.addIssue({
        code: "custom",
        path: ["personal_id"],
        message: "badPersonalId",
      });
  });
export const personalIdSchema = z
  .object({
    id: z.string().max(80),
    personal_id: z.string().trim().max(30),
    foreign: z.union([z.boolean(), z.literal("on")]).optional(),
  })
  .superRefine((v, ctx) => {
    if (!personalIdOk(v.personal_id, v.foreign === true || v.foreign === "on"))
      ctx.addIssue({
        code: "custom",
        path: ["personal_id"],
        message: "badPersonalId",
      });
  });
export const loginSchema = z.object({
  login: z.string().trim().min(3).max(180),
  password: z.string().max(128),
});
export const bookingSchema = z.object({
  city: z.enum(["akhalkalaki", "ninotsminda"]),
  program: z.enum(["theory", "practice", "individual", "group", "exam"]),
  gearbox: z.enum(["manual", "automatic", "none"]),
  instructor_id: z.string().max(80).nullable().optional(),
  slot_id: z.string().max(80).nullable().optional(),
  slot_ids: z.array(z.string().max(80)).min(1).max(30).optional(),
  package_id: z.string().max(100).nullable().optional(),
  lesson_kind: z.enum(["yard", "city", "theory", "exam"]).optional(),
  name: z.string().trim().min(2).max(100),
  contact: z.string().trim().min(5).max(180),
  note: z.string().max(1200).default(""),
  /** The office books on behalf of this student (after agreeing the time by phone). */
  user_id: z.string().max(80).optional(),
  consent: z.literal(true),
  website: z.string().max(0).default(""),
});
export const questionSchema = z
  .object({
    question: z.string().min(5).max(2000),
    options: z.array(z.string().min(1).max(1000)).min(2).max(6),
    correct: z.number().int().min(0).max(5),
    explanation: z.string().min(1).max(3000),
    topic: z.string().max(100),
    // an optional picture (a sign, a road situation): an https link or a file of this site
    image: z
      .string()
      .max(500)
      .regex(/^(https:\/\/|\/api\/files\/)/)
      .optional(),
    locale: localeSchema,
    source: z.url(),
    verified: z.literal(true),
    status: z.enum(["draft", "published"]),
    verifiedAt: z.iso.date(),
  })
  .refine((v) => v.correct < v.options.length);
export function anonymize(s: string) {
  return s
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[email]")
    .replace(/(?:\+?\d[\d\s()\-]{7,}\d)/g, "[phone]")
    .replace(/https?:\/\/\S+/g, "[url]")
    .replace(/@[\p{L}\p{N}_.]+/gu, "[account]");
}
const blankToUndefined = (v: unknown) =>
  v === "" || v === null ? undefined : v;
// An empty price stays empty ("price on request"); it must never become 0 ₾.
const optionalPrice = z.preprocess(
  (v) => (v === null || v === undefined ? "" : v),
  z.union([z.literal(""), z.coerce.number().min(0).max(100000)]),
);
const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === null || v === undefined ? "" : v),
    z.union([z.literal(""), z.coerce.number().int().min(min).max(max)]),
  );
export const packageSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().max(1500).default(""),
  // theory courses are sold by duration, driving by the lesson, exams as a set
  group: z.enum(["theory", "driving", "exam"]).default("driving"),
  priceType: z.enum(["total", "perLesson"]).default("total"),
  lessons: z.coerce.number().int().min(1).max(30),
  weeks: optionalInt(1, 52),
  // exam sets: how many routes one lesson covers
  routes: optionalInt(1, 20),
  // recurring group courses: first start date and the interval between starts
  startDate: z.union([z.literal(""), z.iso.date()]).default(""),
  cycleDays: optionalInt(1, 120),
  lessonMinutes: optionalInt(15, 240),
  lessonMinutesMax: optionalInt(15, 240),
  price: optionalPrice,
  oldPrice: optionalPrice,
  program: z
    .enum(["theory", "practice", "individual", "group", "exam"])
    .default("practice"),
  gearbox: z.enum(["manual", "automatic", "none"]).default("none"),
  features: z.array(z.string().trim().min(1).max(160)).max(12).default([]),
  featured: z.boolean().default(false),
  // false = the school sets the schedule (e.g. group theory); sign-up by phone
  bookable: z.boolean().default(true),
  order: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(0).max(999).default(0),
  ),
  locale: localeSchema,
  status: z.enum(["draft", "published"]),
});
/** Documents and certificates: priced, not bookable in the calendar. */
export const serviceSchema = z.object({
  title: z.string().trim().min(2).max(200),
  price: optionalPrice,
  term: z.string().max(120).default(""),
  description: z.string().max(600).default(""),
  order: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(0).max(999).default(0),
  ),
  locale: localeSchema,
  status: z.enum(["draft", "published"]),
});
