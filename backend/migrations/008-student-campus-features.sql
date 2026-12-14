-- Expand student-facing campus features: membership workflow & history,
-- club announcements, saved events, opportunities, notifications, and feedback.
-- Strictly additive; preserves all existing rows and constraints.
BEGIN;

-- 1. Club memberships workflow columns
ALTER TABLE public.club_memberships
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS reviewed_by INTEGER REFERENCES public.users(user_id),
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS review_note TEXT;

ALTER TABLE public.club_memberships
  DROP CONSTRAINT IF EXISTS club_memberships_status_check;
ALTER TABLE public.club_memberships
  ADD CONSTRAINT club_memberships_status_check
  CHECK (status IN ('pending', 'approved', 'rejected'));

CREATE TABLE IF NOT EXISTS public.club_membership_history (
  history_id BIGSERIAL PRIMARY KEY,
  membership_id INTEGER,
  user_id INTEGER NOT NULL REFERENCES public.users(user_id) ON DELETE CASCADE,
  club_id INTEGER NOT NULL REFERENCES public.clubs(club_id) ON DELETE CASCADE,
  action VARCHAR(20) NOT NULL CHECK (action IN ('requested', 'approved', 'rejected', 'left')),
  actor_user_id INTEGER REFERENCES public.users(user_id),
  note TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS club_membership_history_club_idx
  ON public.club_membership_history (club_id, created_at DESC);

-- 2. Club-scoped & important announcements
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS club_id INTEGER REFERENCES public.clubs(club_id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS is_important BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS announcements_club_idx
  ON public.announcements (club_id, published_at DESC);

-- 3. Saved events (bookmarks)
CREATE TABLE IF NOT EXISTS public.saved_events (
  saved_id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(user_id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES public.events(event_id) ON DELETE CASCADE,
  saved_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, event_id)
);

CREATE INDEX IF NOT EXISTS saved_events_user_idx
  ON public.saved_events (user_id, saved_at DESC);

-- 4. Campus opportunities
CREATE TABLE IF NOT EXISTS public.opportunities (
  opportunity_id BIGSERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('Hackathon', 'Competition', 'Workshop', 'Internship', 'Volunteering')),
  organization VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  deadline DATE,
  apply_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INTEGER NOT NULL REFERENCES public.users(user_id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS opportunities_active_deadline_idx
  ON public.opportunities (is_active, deadline ASC, created_at DESC);

-- 5. In-app notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  notification_id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(user_id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS notifications_user_read_idx
  ON public.notifications (user_id, is_read, created_at DESC);

-- 6. Student feedback
CREATE TABLE IF NOT EXISTS public.student_feedback (
  feedback_id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(user_id) ON DELETE CASCADE,
  category VARCHAR(60) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed')),
  admin_note TEXT,
  reviewed_by INTEGER REFERENCES public.users(user_id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS student_feedback_status_idx
  ON public.student_feedback (status, created_at DESC);

COMMIT;
