import { z } from 'zod';

// Turns a create schema into a PATCH schema: every field optional and no
// defaults, so a partial update never overwrites fields the client left out.
export function patchOf(shape) {
  const fields = {};
  for (const [key, field] of Object.entries(shape)) {
    fields[key] = (field instanceof z.ZodDefault ? field.removeDefault() : field).optional();
  }
  return z.object(fields);
}
