// Validation rules shared by the API (request validation) and the client
// (real-time form validation). Lengths match the database columns.
import { z } from 'zod';

export const ROLES = ['SUPER_ADMIN', 'CURATOR', 'VISITOR'] as const;
export type Role = (typeof ROLES)[number];

export const EVENT_TYPES = [
  'RIDDLE_OPENED',
  'HINT_USED',
  'ANSWER_WRONG',
  'ANSWER_CLOSE',
  'STEP_SOLVED',
  'QUEST_COMPLETED',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

const email = z.string().trim().toLowerCase().min(1, 'Email is required').max(254).email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128, 'Use at most 128 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, 'Use at least 2 characters')
  .max(40, 'Use at most 40 characters');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  displayName: displayNameSchema,
  email,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

/** Client-only: the sign-up form also has a confirm field. */
export const registerFormSchema = registerSchema
  .extend({ confirmPassword: z.string().min(1, 'Confirm your password') })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });
export type RegisterFormInput = z.infer<typeof registerFormSchema>;

export const answerSchema = z.object({
  answer: z.string().trim().min(1, 'Type a name first').max(80, 'Keep it under 80 characters'),
});
export type AnswerInput = z.infer<typeof answerSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters`)
    .optional()
    .or(z.literal('').transform(() => undefined));

export const artifactSchema = z.object({
  name: z.string().trim().min(2, 'Use at least 2 characters').max(120),
  zone: z.string().trim().min(2, 'Say where it stands').max(120),
  description: optionalText(2000),
  facts: optionalText(2000),
  period: optionalText(120),
  material: optionalText(120),
  sourcesNote: optionalText(2000),
});
export type ArtifactInput = z.infer<typeof artifactSchema>;

export const acceptedAnswerSchema = z.object({
  text: z.string().trim().min(1, 'Empty answer').max(80),
  lang: z.enum(['EN', 'AR']),
});
export const answersListSchema = z.object({
  answers: z.array(acceptedAnswerSchema).min(1, 'Add at least one answer').max(20, 'At most 20 answers'),
});
export type AcceptedAnswerInput = z.infer<typeof acceptedAnswerSchema>;

export const photoMetaSchema = z.object({
  altText: z.string().trim().min(3, 'Describe the photo in a few words').max(200),
});

export const questSchema = z.object({
  title: z.string().trim().min(3, 'Use at least 3 characters').max(120),
  description: z.string().trim().min(10, 'Use at least 10 characters').max(1000),
  badgeName: z.string().trim().min(2, 'Name the badge').max(80),
});
export type QuestInput = z.infer<typeof questSchema>;

export const questStepSchema = z.object({
  artifactId: z.string().uuid('Choose an artifact'),
  riddle: z.string().trim().min(20, 'A riddle needs at least 20 characters').max(600),
  hint: z.string().trim().min(5, 'A hint needs at least 5 characters').max(200),
  nextClue: optionalText(300),
});
export const questStepsSchema = z.object({
  steps: z
    .array(questStepSchema)
    .max(40)
    .refine((s) => new Set(s.map((x) => x.artifactId)).size === s.length, 'Each artifact can appear only once'),
});
export type QuestStepInput = z.infer<typeof questStepSchema>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date');

export const reportRequestSchema = z
  .object({ from: isoDate, to: isoDate })
  .refine((v) => v.from <= v.to, { path: ['to'], message: 'The end date must be on or after the start date' })
  .refine((v) => (Date.parse(v.to) - Date.parse(v.from)) / 86_400_000 <= 366, {
    path: ['to'],
    message: 'A report can cover at most 366 days',
  });
export type ReportRequestInput = z.infer<typeof reportRequestSchema>;

export const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, numbers and single dashes');

export const museumSchema = z.object({
  name: z.string().trim().min(2, 'Use at least 2 characters').max(120),
  slug: slugSchema,
  city: z.string().trim().min(2, 'Name the city').max(80),
  description: z.string().trim().min(20, 'Use at least 20 characters').max(2000),
  isActive: z.boolean().default(true),
});
export type MuseumInput = z.infer<typeof museumSchema>;

export const createStaffSchema = z.object({
  displayName: displayNameSchema,
  email,
  password: passwordSchema,
  role: z.enum(['CURATOR', 'SUPER_ADMIN']),
  museumIds: z.array(z.string().uuid()).max(50).optional(),
});
export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

/** Every paginated list response has this shape. */
export interface Page<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: { path: string; message: string }[] };
}
