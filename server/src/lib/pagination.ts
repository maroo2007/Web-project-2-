import { z } from 'zod';

export const pageQuery = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
};

export function pageArgs(page: number, pageSize: number) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

export function pageMeta(page: number, pageSize: number, total: number) {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Parses `sort=field` / `sort=-field` against an allowlist. */
export function sortParam<T extends string>(allowed: readonly T[], fallback: `${'' | '-'}${T}`) {
  const values = allowed.flatMap((f) => [f, `-${f}`]) as string[];
  return z
    .string()
    .optional()
    .refine((v) => v === undefined || v === '' || values.includes(v), { message: `Sort by one of: ${allowed.join(', ')}` })
    .transform((v) => {
      const raw = v && v !== '' ? v : fallback;
      const desc = raw.startsWith('-');
      return { field: (desc ? raw.slice(1) : raw) as T, dir: (desc ? 'desc' : 'asc') as 'asc' | 'desc' };
    });
}
