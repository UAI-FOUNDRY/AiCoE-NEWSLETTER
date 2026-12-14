-- Historical submissions may omit event_date and event_time. Upcoming event
-- dates and times remain required by backend validation. Apply manually after
-- a verified database backup; this migration does not alter existing rows.
ALTER TABLE events ALTER COLUMN event_date DROP NOT NULL;
ALTER TABLE events ALTER COLUMN event_time DROP NOT NULL;
