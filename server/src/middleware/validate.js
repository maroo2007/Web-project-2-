import { z } from 'zod';
import { badRequest } from '../lib/errors.js';

// validate({ body, query, params }) parses each part with a zod schema and
// replaces it with the parsed (typed, defaulted, stripped) value.
export function validate(schemas) {
  return (req, _res, next) => {
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const schema = schemas[part] instanceof z.ZodType ? schemas[part] : z.object(schemas[part]);
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        const fields = {};
        for (const issue of result.error.issues) {
          const key = issue.path.join('.') || part;
          fields[key] ??= issue.message;
        }
        return next(badRequest('Some fields need attention.', { fields }));
      }
      // Express 4 lets us overwrite req.query; keep the parsed copy on req.valid as well.
      req.valid = { ...req.valid, [part]: result.data };
    }
    next();
  };
}

export const idParam = (name = 'id') => ({ [name]: z.coerce.number().int().positive() });
