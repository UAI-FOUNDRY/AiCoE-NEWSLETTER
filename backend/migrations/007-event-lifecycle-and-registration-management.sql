-- Add reversible event visibility states and soft deletion without deleting
-- events, registrations, or review history. Apply manually after backup.
BEGIN;

ALTER TABLE public.events
  DROP CONSTRAINT IF EXISTS events_status_check;
ALTER TABLE public.events
  ADD CONSTRAINT events_status_check
  CHECK (status IN (
    'draft', 'pending', 'changes_requested', 'rejected', 'published',
    'unpublished', 'deleted'
  )) NOT VALID;
ALTER TABLE public.events
  VALIDATE CONSTRAINT events_status_check;

ALTER TABLE public.event_review_history
  DROP CONSTRAINT IF EXISTS event_review_history_action_check;
ALTER TABLE public.event_review_history
  ADD CONSTRAINT event_review_history_action_check
  CHECK (action IN (
    'approve', 'reject', 'changes', 'unpublish', 'republish', 'delete'
  )) NOT VALID;
ALTER TABLE public.event_review_history
  VALIDATE CONSTRAINT event_review_history_action_check;

CREATE INDEX IF NOT EXISTS event_registrations_event_id_idx
  ON public.event_registrations (event_id);

COMMIT;
