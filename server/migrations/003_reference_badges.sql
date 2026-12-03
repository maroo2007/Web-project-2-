-- 003: badges are reference data the game logic depends on, so they ship with the schema.
INSERT INTO badges (code, title, description) VALUES
  ('first_discovery', 'First discovery', 'Solve your first challenge.'),
  ('sharp_eye', 'Sharp eye', 'Solve a challenge by scanning its QR code in the gallery.'),
  ('unaided', 'Unaided', 'Solve a hard challenge without using a hint.'),
  ('trail_complete', 'Trail complete', 'Finish every challenge in a quest.')
ON CONFLICT (code) DO NOTHING;
