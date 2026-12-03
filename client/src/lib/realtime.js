import { useEffect, useRef } from 'react';

// Live updates over a WebSocket (Supabase Realtime broadcast channels).
// Messages only say "something changed in <topic>"; the component then
// refetches through the authenticated REST API.
let clientPromise = null;
function getClient() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }),
  );
  return clientPromise;
}

export function useLiveTopic(topic, onMessage, { enabled = true } = {}) {
  const handler = useRef(onMessage);
  handler.current = onMessage;

  useEffect(() => {
    if (!enabled || !topic) return undefined;
    const clientP = getClient();
    if (!clientP) return undefined;
    let channel;
    let cancelled = false;
    clientP.then((client) => {
      if (cancelled) return;
      channel = client
        .channel(topic, { config: { broadcast: { self: false } } })
        .on('broadcast', { event: '*' }, (msg) => handler.current?.(msg.event, msg.payload))
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) clientP.then((client) => client.removeChannel(channel));
    };
  }, [topic, enabled]);
}
