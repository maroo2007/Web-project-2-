import { z } from 'zod';

export const paginationSchema = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

export function pageClause({ page, pageSize }) {
  return { limit: pageSize, offset: (page - 1) * pageSize };
}

export function pageResult(rows, total, { page, pageSize }) {
  return {
    data: rows,
    pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}

// Builds a WHERE clause from optional filters while keeping every value parameterized.
export class WhereBuilder {
  constructor(params = []) {
    this.parts = [];
    this.params = params;
  }
  add(sqlWithPlaceholder, value) {
    if (value === undefined || value === null || value === '') return this;
    this.params.push(value);
    this.parts.push(sqlWithPlaceholder.replaceAll('?', `$${this.params.length}`));
    return this;
  }
  raw(sql) {
    this.parts.push(sql);
    return this;
  }
  get sql() {
    return this.parts.length ? `WHERE ${this.parts.join(' AND ')}` : '';
  }
}
