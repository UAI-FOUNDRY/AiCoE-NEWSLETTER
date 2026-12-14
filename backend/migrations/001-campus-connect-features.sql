ALTER TABLE clubs
  ADD COLUMN IF NOT EXISTS category VARCHAR(100),
  ADD COLUMN IF NOT EXISTS president_name VARCHAR(160),
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(40),
  ADD COLUMN IF NOT EXISTS discord_url TEXT,
  ADD COLUMN IF NOT EXISTS instagram_url TEXT,
  ADD COLUMN IF NOT EXISTS linkedin_url TEXT;

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS category VARCHAR(80) NOT NULL DEFAULT 'Event',
  ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS registration_url TEXT,
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS submitted_by INTEGER REFERENCES users(user_id),
  ADD COLUMN IF NOT EXISTS reviewed_by INTEGER REFERENCES users(user_id),
  ADD COLUMN IF NOT EXISTS review_note TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'events_status_check'
      AND conrelid = 'events'::regclass
  ) THEN
    ALTER TABLE events
      ADD CONSTRAINT events_status_check
      CHECK (status IN ('draft', 'pending', 'changes_requested', 'rejected', 'published'));
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS events_status_date_idx ON events(status, event_date);
CREATE INDEX IF NOT EXISTS events_club_status_idx ON events(club_id, status);

CREATE TABLE IF NOT EXISTS event_review_history (
  history_id BIGSERIAL PRIMARY KEY,
  event_id INTEGER NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
  actor_user_id INTEGER NOT NULL REFERENCES users(user_id),
  action VARCHAR(16) NOT NULL CHECK (action IN ('approve', 'reject', 'changes')),
  note TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS event_review_history_event_idx
  ON event_review_history(event_id, created_at);

CREATE TABLE IF NOT EXISTS event_registrations (
  registration_id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
  registered_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, event_id)
);

ALTER TABLE newsletters
  ADD COLUMN IF NOT EXISTS summary TEXT,
  ADD COLUMN IF NOT EXISTS category VARCHAR(80) NOT NULL DEFAULT 'Campus News',
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS announcements (
  announcement_id BIGSERIAL PRIMARY KEY,
  category VARCHAR(100) NOT NULL,
  title VARCHAR(240) NOT NULL,
  description TEXT NOT NULL,
  deadline VARCHAR(160) NOT NULL DEFAULT '',
  target_url TEXT,
  created_by INTEGER NOT NULL REFERENCES users(user_id),
  published_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS announcements_published_idx
  ON announcements(published_at DESC);
