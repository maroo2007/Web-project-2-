-- One-time setup of the managed Supabase database, run once as the "postgres"
-- user in the Supabase SQL editor before the first migration.
-- Replace <APP_DB_PASSWORD> with a long random value and put the same value
-- in DATABASE_URL (server/.env locally, Vercel environment variables in production).

-- 1. A dedicated least-privilege role for the API (not the superuser).
CREATE ROLE musequest_app WITH LOGIN PASSWORD '<APP_DB_PASSWORD>';
GRANT USAGE, CREATE ON SCHEMA public TO musequest_app;

-- 2. Real-time broadcasts. realtime.send() writes to Supabase Realtime, which
--    pushes the message to every browser subscribed to the topic over WebSockets.
--    The wrapper runs with the owner's rights so the app role needs no access
--    to the realtime schema itself.
CREATE OR REPLACE FUNCTION public.mq_broadcast(payload jsonb, event text, topic text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM realtime.send(payload, event, topic, false);
END $$;
REVOKE ALL ON FUNCTION public.mq_broadcast(jsonb, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mq_broadcast(jsonb, text, text) TO musequest_app;

-- Connection string format (transaction pooler, port 6543):
-- postgresql://musequest_app.<project-ref>:<APP_DB_PASSWORD>@<pooler-host>:6543/postgres
