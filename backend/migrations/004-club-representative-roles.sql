-- Expand canonical application roles without rewriting existing user records.
-- Apply manually after review; this migration is not executed by the app.
BEGIN;

ALTER TABLE public.users
  ADD CONSTRAINT users_role_check_expanded
  CHECK (role IN (
    'Admin', 'Patron', 'Secretary 1', 'Secretary 2', 'Guest',
    'primary_admin', 'secondary_admin', 'club_admin', 'guest'
  )) NOT VALID;

ALTER TABLE public.users DROP CONSTRAINT users_role_check;
ALTER TABLE public.users RENAME CONSTRAINT users_role_check_expanded TO users_role_check;
ALTER TABLE public.users VALIDATE CONSTRAINT users_role_check;

CREATE OR REPLACE FUNCTION public.assert_club_admin_has_one_membership(p_user_id integer)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_role character varying(20);
  v_membership_count bigint;
BEGIN
  SELECT u.role INTO v_role
  FROM public.users u
  WHERE u.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_role <> 'club_admin' THEN
    RETURN;
  END IF;

  SELECT COUNT(*) INTO v_membership_count
  FROM public.club_memberships cm
  WHERE cm.user_id = p_user_id;

  IF v_membership_count <> 1 THEN
    RAISE EXCEPTION 'A club_admin account must have exactly one club membership (user_id=%).', p_user_id
      USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_club_admin_membership_cardinality()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_TABLE_NAME = 'users' THEN
    IF TG_OP = 'DELETE' THEN
      PERFORM public.assert_club_admin_has_one_membership(OLD.user_id);
    ELSE
      PERFORM public.assert_club_admin_has_one_membership(NEW.user_id);
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM public.assert_club_admin_has_one_membership(NEW.user_id);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.assert_club_admin_has_one_membership(OLD.user_id);
  ELSE
    PERFORM public.assert_club_admin_has_one_membership(OLD.user_id);
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      PERFORM public.assert_club_admin_has_one_membership(NEW.user_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS users_club_admin_membership_cardinality ON public.users;
CREATE CONSTRAINT TRIGGER users_club_admin_membership_cardinality
AFTER INSERT OR UPDATE OR DELETE ON public.users
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.check_club_admin_membership_cardinality();

DROP TRIGGER IF EXISTS memberships_club_admin_cardinality ON public.club_memberships;
CREATE CONSTRAINT TRIGGER memberships_club_admin_cardinality
AFTER INSERT OR UPDATE OR DELETE ON public.club_memberships
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.check_club_admin_membership_cardinality();

COMMIT;
