-- Required by Event Submission and Admin Approval. Apply manually after review;
-- this file is intentionally not executed by the application or this change.
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS event_time TIME,
  ADD COLUMN IF NOT EXISTS expected_participants BIGINT,
  ADD COLUMN IF NOT EXISTS poster_data BYTEA,
  ADD COLUMN IF NOT EXISTS poster_mime_type VARCHAR(32);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'events_expected_participants_positive'
      AND conrelid = 'events'::regclass
  ) THEN
    ALTER TABLE events
      ADD CONSTRAINT events_expected_participants_positive
      CHECK (expected_participants IS NULL OR expected_participants >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'events_poster_mime_type_check'
      AND conrelid = 'events'::regclass
  ) THEN
    ALTER TABLE events
      ADD CONSTRAINT events_poster_mime_type_check
      CHECK (poster_mime_type IS NULL OR poster_mime_type IN ('image/png', 'image/jpeg'));
  END IF;
END;
$$;
