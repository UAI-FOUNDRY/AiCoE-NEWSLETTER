-- Add optional club ownership to existing newsletter records. Existing articles
-- remain campus-wide (club_id NULL) and all existing content is preserved.
BEGIN;

ALTER TABLE public.newsletters
  ADD COLUMN IF NOT EXISTS club_id INTEGER
    REFERENCES public.clubs(club_id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS newsletters_club_published_idx
  ON public.newsletters (club_id, published_at DESC, newsletter_id DESC);

COMMIT;
