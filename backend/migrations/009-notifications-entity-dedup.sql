-- Add related entity metadata and optional deduplication key for notifications.
BEGIN;

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS related_entity_type VARCHAR(40),
  ADD COLUMN IF NOT EXISTS related_entity_id BIGINT,
  ADD COLUMN IF NOT EXISTS dedup_key VARCHAR(160);

CREATE UNIQUE INDEX IF NOT EXISTS notifications_user_dedup_idx
  ON public.notifications (user_id, dedup_key)
  WHERE dedup_key IS NOT NULL;

COMMIT;
