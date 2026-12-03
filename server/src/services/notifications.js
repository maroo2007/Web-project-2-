import { db } from '../db.js';

// Stores an in-app notification for every curator on a museum's staff.
export async function notifyMuseumStaff(museumId, { type, title, body = '', link = null }) {
  await db.query(
    `INSERT INTO notifications (user_id, type, title, body, link)
     SELECT ms.user_id, $2, $3, $4, $5 FROM museum_staff ms WHERE ms.museum_id = $1`,
    [museumId, type, title, body, link],
  );
}

export async function notifyUser(userId, { type, title, body = '', link = null }) {
  await db.query('INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, $2, $3, $4, $5)', [
    userId,
    type,
    title,
    body,
    link,
  ]);
}
