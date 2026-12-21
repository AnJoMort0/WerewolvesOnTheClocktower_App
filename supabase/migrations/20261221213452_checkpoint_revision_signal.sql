-- Revision invalidation only: private checkpoints remain outside Realtime.
BEGIN;
ALTER TABLE public.rooms ADD COLUMN checkpoint_revision bigint NOT NULL DEFAULT 0
  CHECK (checkpoint_revision BETWEEN 0 AND 9007199254740991);

UPDATE public.rooms AS r SET checkpoint_revision = c.revision
FROM public.gm_checkpoints AS c WHERE c.room_id = r.id;

CREATE FUNCTION public.signal_gm_checkpoint_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  UPDATE public.rooms SET checkpoint_revision = NEW.revision
  WHERE id = NEW.room_id AND checkpoint_revision IS DISTINCT FROM NEW.revision;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.signal_gm_checkpoint_revision() FROM PUBLIC;
CREATE TRIGGER signal_gm_checkpoint_revision
AFTER INSERT OR UPDATE OF revision ON public.gm_checkpoints
FOR EACH ROW EXECUTE FUNCTION public.signal_gm_checkpoint_revision();
COMMIT;
