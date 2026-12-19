-- Install only. The owner runs this transaction in each SQL Editor before frontend rollout.
BEGIN;
-- Existing hosted roles already have DELETE. Fresh installations need it.
GRANT DELETE ON public.rooms TO anon, authenticated;
-- Only the new RPC enables this transaction-local policy. The old frontend
-- must not start deleting rooms before its confirmation UI is deployed.
CREATE POLICY delete_expired_game_rooms ON public.rooms FOR DELETE TO anon, authenticated
  USING (current_setting('wotct.expiry_request', true) = 'confirmed'
    AND created_at < statement_timestamp() - interval '24 hours');

CREATE OR REPLACE FUNCTION public.delete_expired_game_rooms(p_room_id uuid)
RETURNS TABLE(deleted_count integer, current_deleted boolean)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  PERFORM set_config('wotct.expiry_request', 'confirmed', true);
  RETURN QUERY
  WITH removed AS (
    DELETE FROM public.rooms
    WHERE created_at < statement_timestamp() - interval '24 hours'
    RETURNING id
  )
  SELECT count(*)::integer, coalesce(bool_or(id = p_room_id), false) FROM removed;
  PERFORM set_config('wotct.expiry_request', '', true);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.delete_expired_game_rooms(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_expired_game_rooms(uuid) TO anon, authenticated;
COMMIT;
