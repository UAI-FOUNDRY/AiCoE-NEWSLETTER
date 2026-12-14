-- Store President and Vice President designations on existing club memberships.
-- This migration intentionally assigns no users and changes no existing memberships.
BEGIN;

ALTER TABLE public.club_memberships
  ADD COLUMN representative_position character varying(20);

ALTER TABLE public.club_memberships
  ADD CONSTRAINT club_memberships_representative_position_check
  CHECK (
    representative_position IS NULL OR
    representative_position IN ('president', 'vice_president')
  );

CREATE UNIQUE INDEX club_memberships_one_representative_per_position
  ON public.club_memberships (club_id, representative_position)
  WHERE representative_position IS NOT NULL;

CREATE OR REPLACE FUNCTION public.assert_club_representative_pair(p_club_id integer)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_position_count bigint;
  v_distinct_positions bigint;
  v_invalid_representatives bigint;
BEGIN
  SELECT COUNT(*), COUNT(DISTINCT cm.representative_position)
    INTO v_position_count, v_distinct_positions
  FROM public.club_memberships cm
  WHERE cm.club_id = p_club_id
    AND cm.representative_position IS NOT NULL;

  -- Unassigned clubs remain valid during the explicit, administrator-led rollout.
  -- Any club with representatives must have the complete President/Vice President pair.
  IF v_position_count = 0 THEN
    RETURN;
  END IF;
  IF v_position_count <> 2 OR v_distinct_positions <> 2 THEN
    RAISE EXCEPTION 'A club must have either no representatives or one President and one Vice President (club_id=%).', p_club_id
      USING ERRCODE = '23514';
  END IF;

  SELECT COUNT(*) INTO v_invalid_representatives
  FROM public.club_memberships cm
  JOIN public.users u ON u.user_id = cm.user_id
  WHERE cm.club_id = p_club_id
    AND cm.representative_position IS NOT NULL
    AND (
      u.role <> 'club_admin' OR
      (SELECT COUNT(*) FROM public.club_memberships own_cm WHERE own_cm.user_id = cm.user_id) <> 1
    );

  IF v_invalid_representatives <> 0 THEN
    RAISE EXCEPTION 'Each designated Club Representative must have club_admin role and exactly one club membership (club_id=%).', p_club_id
      USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_club_representative_pair()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_user_id integer;
  v_club_id integer;
BEGIN
  IF TG_TABLE_NAME = 'users' THEN
    IF TG_OP = 'DELETE' THEN
      v_user_id := OLD.user_id;
    ELSE
      v_user_id := NEW.user_id;
    END IF;
    FOR v_club_id IN
      SELECT DISTINCT cm.club_id
      FROM public.club_memberships cm
      WHERE cm.user_id = v_user_id
        AND cm.representative_position IS NOT NULL
    LOOP
      PERFORM public.assert_club_representative_pair(v_club_id);
    END LOOP;
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM public.assert_club_representative_pair(NEW.club_id);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.assert_club_representative_pair(OLD.club_id);
  ELSE
    PERFORM public.assert_club_representative_pair(OLD.club_id);
    IF NEW.club_id IS DISTINCT FROM OLD.club_id THEN
      PERFORM public.assert_club_representative_pair(NEW.club_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER memberships_representative_pair
AFTER INSERT OR UPDATE OR DELETE ON public.club_memberships
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.check_club_representative_pair();

CREATE CONSTRAINT TRIGGER users_representative_pair_role
AFTER UPDATE OR DELETE ON public.users
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.check_club_representative_pair();

COMMIT;
