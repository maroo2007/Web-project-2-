import { config } from '../config.js';
import { db } from '../db.js';

// Real-time push over WebSockets via Supabase Realtime. The API publishes a
// broadcast message from Postgres (realtime.send through a wrapper); browsers hold a
// WebSocket subscription to the topic and react instantly.
//
// Broadcasts carry no private data, only "what changed and where". Clients
// that receive one refetch the details through the authenticated REST API,
// so role checks still decide what each person can see.
//
// Topics:
//   leaderboard            any visitor's score changed (public live leaderboard)
//   museum:<id>            activity in one museum (curator live feed + charts)
export async function broadcast(topic, event, payload = {}) {
  if (!config.realtimeEnabled) return false;
  try {
    // public.mq_broadcast wraps realtime.send(); see server/infra/supabase-setup.sql.
    await db.query('SELECT public.mq_broadcast($1::jsonb, $2, $3)', [
      JSON.stringify({ ...payload, at: new Date().toISOString() }),
      event,
      topic,
    ]);
    return true;
  } catch (err) {
    // A missed live update must never fail the request that caused it.
    console.warn('realtime broadcast failed:', err.message);
    return false;
  }
}
