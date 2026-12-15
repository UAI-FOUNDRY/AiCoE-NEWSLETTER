-- Add optional cover images to newsletter records without changing existing content.
BEGIN;

ALTER TABLE public.newsletters
  ADD COLUMN IF NOT EXISTS cover_image_data BYTEA,
  ADD COLUMN IF NOT EXISTS cover_image_mime_type VARCHAR(20);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'newsletters_cover_image_pair_check'
      AND conrelid = 'public.newsletters'::regclass
  ) THEN
    ALTER TABLE public.newsletters
      ADD CONSTRAINT newsletters_cover_image_pair_check
      CHECK (
        (cover_image_data IS NULL AND cover_image_mime_type IS NULL) OR
        (cover_image_data IS NOT NULL AND cover_image_mime_type IS NOT NULL
          AND cover_image_mime_type IN ('image/png', 'image/jpeg'))
      );
  END IF;
END;
$$;

COMMIT;
