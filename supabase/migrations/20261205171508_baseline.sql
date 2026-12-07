-- Authoritative fresh-install baseline. Never replay against an existing database.
-- Production upgrades are explicit, minimal SQL Editor changes; migration history is untouched.


-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

CREATE TABLE public.rooms (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'lobby'
    CHECK (status IN ('lobby', 'assigning', 'playing', 'finished')),
  gm_token TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  language TEXT NOT NULL DEFAULT 'pt',
  last_activity_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  phase_state JSONB,
  timer_state JSONB,
  game_over_state JSONB,
  timer_defaults JSONB NOT NULL DEFAULT '{"day":300,"tribunal":180}'::jsonb,
  player_action_state JSONB
);

CREATE TABLE public.players (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  seat_position INTEGER,
  character TEXT,
  is_alive BOOLEAN NOT NULL DEFAULT true,
  player_token TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_ready BOOLEAN NOT NULL DEFAULT false,
  last_seen_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_traveller BOOLEAN NOT NULL DEFAULT false,
  traveller_state TEXT,
  traveller_role TEXT,
  traveller_alignment TEXT,

  CONSTRAINT players_traveller_state_check
    CHECK (
      traveller_state IS NULL
      OR traveller_state IN (
        'requested',
        'assigning',
        'revealing',
        'ready',
        'placed',
        'denied',
        'exiled'
      )
    ),

  CONSTRAINT players_traveller_alignment_check
    CHECK (traveller_alignment IS NULL OR traveller_alignment IN ('villager', 'evil')),

  CONSTRAINT players_traveller_fields_check
    CHECK (
      (is_traveller AND traveller_state IS NOT NULL)
      OR
      (
        NOT is_traveller
        AND traveller_state IS NULL
        AND traveller_role IS NULL
        AND traveller_alignment IS NULL
      )
    )
);

-- -----------------------------------------------------------------------------
-- Indexes
-- rooms.code is UNIQUE above, which already creates the required unique index.
-- -----------------------------------------------------------------------------

CREATE INDEX rooms_last_activity_idx
  ON public.rooms (last_activity_at);

CREATE INDEX players_room_id_idx
  ON public.players (room_id);

CREATE INDEX players_room_id_name_idx
  ON public.players (room_id, lower(name));

CREATE INDEX players_room_traveller_state_idx
  ON public.players (room_id, traveller_state)
  WHERE is_traveller;

-- -----------------------------------------------------------------------------
-- Row Level Security and policies
-- These reproduce the current application's permissive access model.
-- -----------------------------------------------------------------------------

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read rooms"
  ON public.rooms
  FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create rooms"
  ON public.rooms
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "GM can update rooms"
  ON public.rooms
  FOR UPDATE
  USING (true);

CREATE POLICY "Anyone can read players"
  ON public.players
  FOR SELECT
  USING (true);

CREATE POLICY "Anyone can join"
  ON public.players
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update players"
  ON public.players
  FOR UPDATE
  USING (true);

CREATE POLICY "Anyone can delete players"
  ON public.players
  FOR DELETE
  USING (true);

-- -----------------------------------------------------------------------------
-- Activity tracking
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.touch_room_activity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'rooms' THEN
    NEW.last_activity_at = now();

    IF NEW.status = 'finished' AND OLD.status IS DISTINCT FROM NEW.status THEN
      NEW.completed_at = now();
    END IF;

    RETURN NEW;
  END IF;

  UPDATE public.rooms
  SET last_activity_at = now()
  WHERE id = COALESCE(NEW.room_id, OLD.room_id);

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER touch_rooms_activity
BEFORE UPDATE ON public.rooms
FOR EACH ROW
EXECUTE FUNCTION public.touch_room_activity();

CREATE TRIGGER touch_players_room_activity
AFTER INSERT OR UPDATE OR DELETE ON public.players
FOR EACH ROW
EXECUTE FUNCTION public.touch_room_activity();

-- -----------------------------------------------------------------------------
-- Room cleanup helper
-- Stale rooms are eligible regardless
-- of status, with a default retention period of five days. Deleting a room also
-- deletes its players through the ON DELETE CASCADE foreign key.
--
-- This baseline does not schedule automatic cleanup.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.cleanup_old_rooms(
  retention INTERVAL DEFAULT INTERVAL '5 days'
)
RETURNS integer
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  deleted_count integer;
BEGIN
  DELETE FROM public.rooms
  WHERE last_activity_at < now() - retention;

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

COMMENT ON FUNCTION public.cleanup_old_rooms(INTERVAL)
  IS 'Deletes rooms with no activity during the retention period, regardless of game status. Associated players are removed through ON DELETE CASCADE.';

-- -----------------------------------------------------------------------------
-- Explicit API grants
-- RLS policies above still determine which rows anon/authenticated clients can use.
-- -----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE
  ON TABLE public.rooms
  TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.players
  TO anon, authenticated;

-- Keep privileged maintenance clients working on fresh projects and resets
-- when automatic Data API grants for new public tables are disabled.
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.rooms, public.players
  TO service_role;

-- Preserve the existing cleanup authorization.
-- Because the function is SECURITY INVOKER and rooms has no DELETE RLS policy,
-- anonymous callers cannot actually delete rooms through it; privileged/manual
-- invocation can do so. This can be redesigned separately without changing the
-- fresh-project baseline.
GRANT EXECUTE
  ON FUNCTION public.cleanup_old_rooms(INTERVAL)
  TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- Realtime
-- -----------------------------------------------------------------------------

ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.players;


-- GM-resolved state for trusted rooms. Keep it out of the Realtime publication.
CREATE TABLE public.gm_checkpoints (
  room_id uuid PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
  revision bigint NOT NULL CHECK (revision > 0),
  command_id text NOT NULL CHECK (length(command_id) BETWEEN 1 AND 100),
  checkpoint jsonb NOT NULL
);

ALTER TABLE public.gm_checkpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Trusted rooms can recover a GM checkpoint" ON public.gm_checkpoints
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Trusted rooms can create a GM checkpoint" ON public.gm_checkpoints
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Trusted rooms can update a GM checkpoint" ON public.gm_checkpoints
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE ON public.gm_checkpoints TO anon, authenticated, service_role;



CREATE FUNCTION public.get_server_time()
RETURNS bigint
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;
$$;

CREATE FUNCTION public.transition_room_timer(
  p_room_id uuid,
  p_action text,
  p_expected_revision bigint,
  p_mutation_id text,
  p_phase text DEFAULT NULL,
  p_phase_number integer DEFAULT NULL,
  p_beginner_mode boolean DEFAULT NULL,
  p_duration_seconds integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_phase jsonb;
  v_timer jsonb;
  v_defaults jsonb;
  v_revision bigint;
  v_now_ms bigint;
  v_deadline_ms bigint;
  v_remaining_ms bigint;
  v_default_seconds integer;
  v_phase_changed boolean := false;
  v_timer_changed boolean := false;
  v_changed boolean;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('set_phase', 'start', 'pause', 'reset', 'set_duration', 'complete')
    OR p_mutation_id IS NULL OR length(p_mutation_id) NOT BETWEEN 1 AND 100
    OR p_expected_revision IS NULL OR p_expected_revision < 0 THEN
    RAISE EXCEPTION 'TIMER_INVALID_COMMAND';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'TIMER_ROOM_NOT_FOUND'; END IF;

  v_phase := v_room.phase_state;
  v_timer := v_room.timer_state;
  v_defaults := coalesce(v_room.timer_defaults, '{}'::jsonb);
  IF v_timer IS NOT NULL AND (v_timer->>'version') IS DISTINCT FROM '2' THEN
    RAISE EXCEPTION 'TIMER_STATE_UNSUPPORTED';
  END IF;
  v_revision := coalesce((v_timer->>'revision')::bigint, 0);
  v_now_ms := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;

  -- A lost response may cause the same request to arrive again. Never repeat its write.
  IF v_timer->>'lastMutationId' = p_mutation_id THEN
    RETURN jsonb_build_object('phaseState', v_phase, 'timerState', v_timer,
      'timerDefaults', v_defaults, 'serverNowMs', v_now_ms, 'changed', false);
  END IF;
  IF v_revision <> p_expected_revision THEN RAISE EXCEPTION 'TIMER_STALE_REVISION'; END IF;

  IF p_action = 'set_phase' THEN
    IF p_phase IS NULL OR p_phase NOT IN ('night', 'day', 'tribunal')
      OR p_phase_number IS NULL OR p_phase_number < 1 OR p_beginner_mode IS NULL THEN
      RAISE EXCEPTION 'TIMER_INVALID_PHASE';
    END IF;
    v_phase_changed := v_phase IS NULL OR (v_phase->>'phase') IS DISTINCT FROM p_phase
      OR (v_phase->>'number')::integer IS DISTINCT FROM p_phase_number;
    v_phase := jsonb_build_object('phase', p_phase, 'number', p_phase_number,
      'beginnerMode', p_beginner_mode);
    IF v_phase_changed OR v_timer IS NULL OR (v_timer->>'phase') IS DISTINCT FROM p_phase
      OR (v_timer->>'phaseNumber')::integer IS DISTINCT FROM p_phase_number THEN
      IF p_phase = 'night' THEN
        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,
          'phase', 'night', 'phaseNumber', p_phase_number, 'status', 'inactive',
          'remainingMs', 0, 'deadlineAt', NULL, 'lastMutationId', p_mutation_id);
      ELSE
        v_default_seconds := coalesce((v_defaults->>p_phase)::integer,
          CASE p_phase WHEN 'day' THEN 300 ELSE 180 END);
        IF v_default_seconds NOT BETWEEN 1 AND 1859 THEN
          v_default_seconds := CASE p_phase WHEN 'day' THEN 300 ELSE 180 END;
        END IF;
        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,
          'phase', p_phase, 'phaseNumber', p_phase_number, 'status', 'paused',
          'remainingMs', v_default_seconds * 1000, 'deadlineAt', NULL,
          'lastMutationId', p_mutation_id);
      END IF;
      v_timer_changed := true;
    ELSIF v_phase IS DISTINCT FROM v_room.phase_state THEN
      -- A mode-only phase edit still advances the revision, so an older edit cannot overwrite it.
      v_timer := v_timer || jsonb_build_object('revision', v_revision + 1,
        'lastMutationId', p_mutation_id);
      v_timer_changed := true;
    END IF;
  ELSE
    IF p_phase IS NULL OR p_phase NOT IN ('day', 'tribunal')
      OR p_phase_number IS NULL OR p_phase_number < 1
      OR (v_phase->>'phase') IS DISTINCT FROM p_phase
      OR (v_phase->>'number')::integer IS DISTINCT FROM p_phase_number
      OR v_timer IS NULL OR (v_timer->>'phase') IS DISTINCT FROM p_phase
      OR (v_timer->>'phaseNumber')::integer IS DISTINCT FROM p_phase_number THEN
      RAISE EXCEPTION 'TIMER_PHASE_MISMATCH';
    END IF;
    v_default_seconds := coalesce((v_defaults->>p_phase)::integer,
      CASE p_phase WHEN 'day' THEN 300 ELSE 180 END);
    IF v_default_seconds NOT BETWEEN 1 AND 1859 THEN
      v_default_seconds := CASE p_phase WHEN 'day' THEN 300 ELSE 180 END;
    END IF;
    IF p_action = 'set_duration' THEN
      IF p_duration_seconds IS NULL OR p_duration_seconds NOT BETWEEN 1 AND 1859 THEN
        RAISE EXCEPTION 'TIMER_INVALID_DURATION';
      END IF;
      v_defaults := jsonb_set(v_defaults, ARRAY[p_phase], to_jsonb(p_duration_seconds), true);
      IF v_timer->>'status' IS DISTINCT FROM 'paused'
        OR (v_timer->>'remainingMs')::bigint IS DISTINCT FROM p_duration_seconds::bigint * 1000 THEN
        v_remaining_ms := p_duration_seconds::bigint * 1000;
        v_timer_changed := true;
      ELSIF v_defaults IS DISTINCT FROM v_room.timer_defaults THEN
        -- A default-only edit must also invalidate commands based on the old revision.
        v_timer := v_timer || jsonb_build_object('revision', v_revision + 1,
          'lastMutationId', p_mutation_id);
      END IF;
    ELSIF p_action = 'reset' THEN
      IF v_timer->>'status' IS DISTINCT FROM 'paused'
        OR (v_timer->>'remainingMs')::bigint IS DISTINCT FROM v_default_seconds::bigint * 1000 THEN
        v_remaining_ms := v_default_seconds::bigint * 1000;
        v_timer_changed := true;
      END IF;
    ELSIF p_action = 'start' THEN
      IF v_timer->>'status' = 'running' THEN
        v_deadline_ms := floor(extract(epoch FROM (v_timer->>'deadlineAt')::timestamptz) * 1000)::bigint;
      END IF;
      IF v_timer->>'status' IS DISTINCT FROM 'running' OR v_deadline_ms <= v_now_ms THEN
        v_remaining_ms := CASE WHEN v_timer->>'status' = 'paused'
          AND (v_timer->>'remainingMs')::bigint > 0
          THEN (v_timer->>'remainingMs')::bigint ELSE v_default_seconds::bigint * 1000 END;
        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,
          'phase', p_phase, 'phaseNumber', p_phase_number, 'status', 'running',
          'remainingMs', v_remaining_ms,
          'deadlineAt', to_timestamp((v_now_ms + v_remaining_ms) / 1000.0),
          'lastMutationId', p_mutation_id);
        v_timer_changed := true;
      END IF;
    ELSIF p_action IN ('pause', 'complete') AND v_timer->>'status' = 'running' THEN
      v_deadline_ms := floor(extract(epoch FROM (v_timer->>'deadlineAt')::timestamptz) * 1000)::bigint;
      v_remaining_ms := greatest(0, v_deadline_ms - v_now_ms);
      IF p_action = 'pause' OR v_remaining_ms = 0 THEN
        v_timer_changed := true;
      END IF;
    END IF;

    IF v_timer_changed AND p_action IN ('reset', 'set_duration', 'pause', 'complete') THEN
      v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,
        'phase', p_phase, 'phaseNumber', p_phase_number,
        'status', CASE WHEN v_remaining_ms = 0 THEN 'done' ELSE 'paused' END,
        'remainingMs', v_remaining_ms, 'deadlineAt', NULL,
        'lastMutationId', p_mutation_id);
    END IF;
  END IF;

  v_changed := v_phase IS DISTINCT FROM v_room.phase_state
    OR v_timer IS DISTINCT FROM v_room.timer_state
    OR v_defaults IS DISTINCT FROM v_room.timer_defaults;
  IF v_changed THEN
    UPDATE public.rooms SET phase_state = v_phase, timer_state = v_timer,
      timer_defaults = v_defaults WHERE id = p_room_id;
  END IF;
  RETURN jsonb_build_object('phaseState', v_phase, 'timerState', v_timer,
    'timerDefaults', v_defaults, 'serverNowMs', v_now_ms, 'changed', v_changed);
END;
$$;

CREATE FUNCTION public.read_gm_checkpoint(p_room_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'revision', coalesce(c.revision, 0),
    'commandId', c.command_id,
    'checkpoint', c.checkpoint,
    'phaseState', r.phase_state,
    'timerState', r.timer_state,
    'timerDefaults', r.timer_defaults,
    'playerActionState', r.player_action_state
  )
  FROM public.rooms AS r
  LEFT JOIN public.gm_checkpoints AS c ON c.room_id = r.id
  WHERE r.id = p_room_id
$$;

CREATE OR REPLACE FUNCTION public.is_checkpoint_json(p_value jsonb, p_depth integer DEFAULT 0)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
DECLARE item jsonb; property record;
BEGIN
  IF p_value IS NULL OR p_depth IS NULL OR p_depth < 0 OR p_depth > 64 THEN RETURN false; END IF;
  CASE jsonb_typeof(p_value)
    WHEN 'object' THEN
      FOR property IN SELECT key, value FROM jsonb_each(p_value) LOOP
        IF property.key IN ('__proto__','constructor','prototype')
          OR NOT public.is_checkpoint_json(property.value, p_depth + 1) THEN RETURN false; END IF;
      END LOOP;
    WHEN 'array' THEN
      FOR item IN SELECT value FROM jsonb_array_elements(p_value) LOOP
        IF NOT public.is_checkpoint_json(item, p_depth + 1) THEN RETURN false; END IF;
      END LOOP;
    WHEN 'number' THEN
      IF abs((p_value#>>'{}')::numeric) > 1.7976931348623157e308 THEN RETURN false; END IF;
    ELSE NULL;
  END CASE;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_gameplay_checkpoint(p_checkpoint jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF jsonb_typeof(p_checkpoint) IS DISTINCT FROM 'object'
    OR p_checkpoint - ARRAY['version','state'] <> '{}'::jsonb
    OR jsonb_typeof(p_checkpoint->'version') IS DISTINCT FROM 'number'
    OR (p_checkpoint->>'version')::numeric < 1
    OR (p_checkpoint->>'version')::numeric > 9007199254740991
    OR trunc((p_checkpoint->>'version')::numeric) <> (p_checkpoint->>'version')::numeric
    OR jsonb_typeof(p_checkpoint->'state') IS DISTINCT FROM 'object'
    OR octet_length(p_checkpoint::text) > 750000 THEN RETURN false; END IF;
  RETURN public.is_checkpoint_json(p_checkpoint);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.player_action_role(p_kind text)
RETURNS text LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT CASE WHEN p_kind ~ '^([a-z][a-z0-9_]{0,63})-[a-z][a-z0-9_-]{0,63}$'
    AND split_part(p_kind,'-',1) NOT IN ('__proto__','constructor','prototype')
    THEN split_part(p_kind,'-',1) END;
$$;

CREATE OR REPLACE FUNCTION public.submit_room_player_action(p_room_id uuid, p_request jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_state jsonb;
  v_id text := p_request->>'id';
  v_kind text := p_request->>'kind';
  v_actor text := p_request->>'actorPlayerId';
  v_target text := p_request->>'targetPlayerId';
  v_requests jsonb;
BEGIN
  IF jsonb_typeof(p_request) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_request->'id') IS DISTINCT FROM 'string'
    OR length(btrim(v_id)) < 1 OR length(v_id) > 300
    OR public.player_action_role(v_kind) IS NULL
    OR jsonb_typeof(p_request->'actorPlayerId') IS DISTINCT FROM 'string'
    OR jsonb_typeof(p_request->'targetPlayerId') IS DISTINCT FROM 'string' THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_REQUEST';
  END IF;

  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{"version":1,"requests":[],"powerUses":{}}'::jsonb)
    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;
  IF v_state->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'
    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'
    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_actor) THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_ACTOR';
  END IF;
  IF v_kind = 't09-resurrect' THEN
    IF v_target !~ '^[a-z]{1,2}[0-9]{2}b?$' THEN RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET'; END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_target) THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET';
  END IF;

  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_state->'resolutions') AS r(entry) WHERE entry->>'requestId' = v_id) THEN
    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state);
  END IF;
  v_requests := v_state->'requests';
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_requests) AS r(entry)
      WHERE entry->>'id' = v_id OR (entry->>'actorPlayerId' = v_actor AND entry->>'kind' = v_kind)) THEN
    RETURN jsonb_build_object('status', 'already-pending', 'state', v_state);
  END IF;
  IF jsonb_array_length(v_requests) >= 200 THEN RAISE EXCEPTION 'PLAYER_ACTION_TOO_MANY_REQUESTS'; END IF;

  v_requests := v_requests || jsonb_build_array(jsonb_build_object('id', v_id, 'kind', v_kind,
    'actorPlayerId', v_actor, 'targetPlayerId', v_target,
    'requestedAt', floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint));
  v_state := v_state || jsonb_build_object('requests', v_requests,
    'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);
  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;
  RETURN jsonb_build_object('status', 'submitted', 'state', v_state);
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_room_player_action(
  p_room_id uuid,
  p_request_id text,
  p_mutation_id text,
  p_accepted boolean,
  p_power_uses integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_state jsonb;
  v_request jsonb;
  v_resolutions jsonb;
  v_resolution jsonb;
  v_role text;
  v_actor text;
  v_power_uses jsonb;
  v_requests jsonb;
BEGIN
  IF p_request_id IS NULL OR length(btrim(p_request_id)) < 1 OR length(p_request_id) > 300
    OR p_mutation_id IS NULL OR length(btrim(p_mutation_id)) < 1 OR length(p_mutation_id) > 300
    OR p_accepted IS NULL OR (p_power_uses IS NOT NULL AND (NOT p_accepted OR p_power_uses < 0)) THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_RESOLUTION';
  END IF;

  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{"version":1,"requests":[],"powerUses":{}}'::jsonb)
    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;
  IF v_state->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'
    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'
    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';
  END IF;

  v_resolutions := coalesce(v_state->'resolutions', '[]'::jsonb);
  SELECT entry INTO v_resolution FROM jsonb_array_elements(v_resolutions) AS r(entry)
    WHERE entry->>'requestId' = p_request_id LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state, 'resolution', v_resolution);
  END IF;

  SELECT entry INTO v_request FROM jsonb_array_elements(v_state->'requests') AS r(entry)
    WHERE entry->>'id' = p_request_id LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'missing', 'state', v_state); END IF;
  v_role := public.player_action_role(v_request->>'kind');
  v_actor := v_request->>'actorPlayerId';
  IF v_role IS NULL OR v_actor IS NULL THEN RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED'; END IF;

  v_resolution := jsonb_build_object('requestId', p_request_id, 'mutationId', p_mutation_id, 'accepted', p_accepted);
  v_power_uses := v_state->'powerUses';
  IF p_power_uses IS NOT NULL THEN
    v_resolution := v_resolution || jsonb_build_object('uses', p_power_uses);
    v_power_uses := jsonb_set(v_power_uses, ARRAY[v_role],
      coalesce(v_power_uses->v_role, '{}'::jsonb) || jsonb_build_object(v_actor, p_power_uses));
  END IF;
  v_resolutions := v_resolutions || jsonb_build_array(v_resolution);
  -- Bound the acknowledgement history included in each room update.
  WHILE jsonb_array_length(v_resolutions) > 32 LOOP v_resolutions := v_resolutions - 0; END LOOP;
  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests
    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)
    WHERE entry->>'id' IS DISTINCT FROM p_request_id;
  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses,
    'resolutions', v_resolutions, 'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);
  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;
  RETURN jsonb_build_object('status', 'resolved', 'state', v_state, 'resolution', v_resolution);
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_room_player_actions(
  p_room_id uuid,
  p_expected_revision bigint,
  p_remove_request_ids text[] DEFAULT NULL,
  p_power_uses jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_state jsonb;
  v_revision bigint;
  v_requests jsonb;
  v_power_uses jsonb;
  v_role text;
  v_uses_by_player jsonb;
BEGIN
  IF p_expected_revision IS NULL OR p_expected_revision < 0
    OR EXISTS (SELECT 1 FROM unnest(p_remove_request_ids) AS r(id) WHERE id IS NULL OR length(btrim(id)) < 1 OR length(id) > 300)
    OR (p_power_uses IS NOT NULL AND jsonb_typeof(p_power_uses) IS DISTINCT FROM 'object') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';
  END IF;
  FOR v_role, v_uses_by_player IN SELECT key, value FROM jsonb_each(p_power_uses) LOOP
    IF v_role !~ '^[a-z][a-z0-9_]{0,63}$' OR v_role IN ('__proto__','constructor','prototype') OR jsonb_typeof(v_uses_by_player) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_each(v_uses_by_player) AS use_count
        WHERE jsonb_typeof(use_count.value) IS DISTINCT FROM 'number'
          OR use_count.value::numeric NOT BETWEEN 0 AND 2147483647
          OR trunc(use_count.value::numeric) <> use_count.value::numeric) THEN
      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';
    END IF;
  END LOOP;

  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{"version":1,"requests":[],"powerUses":{}}'::jsonb)
    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;
  IF v_state->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'
    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'
    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';
  END IF;

  v_revision := coalesce((v_state->>'revision')::bigint, 0);
  IF v_revision <> p_expected_revision THEN RETURN jsonb_build_object('status', 'stale', 'state', v_state); END IF;
  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests
    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)
    WHERE NOT coalesce(entry->>'id' = ANY (p_remove_request_ids), false);
  v_power_uses := (v_state->'powerUses') || coalesce(p_power_uses, '{}'::jsonb);
  IF v_requests = v_state->'requests' AND v_power_uses = v_state->'powerUses' THEN
    RETURN jsonb_build_object('status', 'unchanged', 'state', v_state);
  END IF;
  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses, 'revision', v_revision + 1);
  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;
  RETURN jsonb_build_object('status', 'synced', 'state', v_state);
END;
$$;

CREATE OR REPLACE FUNCTION public.commit_gm_checkpoint(p_room_id uuid, p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_saved public.gm_checkpoints%ROWTYPE;
  v_revision bigint;
  v_expected bigint;
  v_command_id text := p_command->>'id';
  v_checkpoint jsonb := p_command->'checkpoint';
  v_phase jsonb := p_command->'phase';
  v_action jsonb := p_command->'decision';
  v_sync jsonb := p_command->'actionSync';
  v_role_uses jsonb;
  v_players jsonb := coalesce(p_command->'players', '[]'::jsonb);
  v_patch jsonb;
  v_player_id uuid;
  v_action_result jsonb;
  v_timer_result jsonb;
  v_status text := p_command->>'roomStatus';
  v_game_over jsonb := p_command->'gameOver';
BEGIN
  IF jsonb_typeof(p_command) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_command->'id') IS DISTINCT FROM 'string'
    OR length(btrim(v_command_id)) NOT BETWEEN 1 AND 100
    OR jsonb_typeof(p_command->'expectedRevision') IS DISTINCT FROM 'number'
    OR (p_command->>'expectedRevision') !~ '^[0-9]{1,16}$'
    OR jsonb_typeof(v_checkpoint) IS DISTINCT FROM 'object'
    OR NOT public.is_gameplay_checkpoint(v_checkpoint)
    OR jsonb_typeof(v_checkpoint->'state') IS DISTINCT FROM 'object'
    OR octet_length(v_checkpoint::text) > 750000
    OR jsonb_typeof(v_players) IS DISTINCT FROM 'array'
    OR (v_status IS NOT NULL AND v_status NOT IN ('playing', 'lobby', 'finished'))
    OR (v_game_over IS NOT NULL AND (v_status IS DISTINCT FROM 'finished'
      OR jsonb_typeof(v_game_over) IS DISTINCT FROM 'object')) THEN
    RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_COMMAND';
  END IF;
  IF jsonb_array_length(v_players) > 100 THEN RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ROSTER'; END IF;
  v_expected := (p_command->>'expectedRevision')::bigint;

  -- Use the same first lock as the timer and queue RPCs.
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_ROOM_NOT_FOUND'; END IF;
  SELECT * INTO v_saved FROM public.gm_checkpoints WHERE room_id = p_room_id;
  v_revision := coalesce(v_saved.revision, 0);
  IF v_saved.command_id = v_command_id THEN
    RETURN jsonb_build_object('status', 'duplicate', 'revision', v_revision, 'commandId', v_command_id,
      'phaseState', v_room.phase_state, 'timerState', v_room.timer_state, 'timerDefaults', v_room.timer_defaults,
      'playerActionState', v_room.player_action_state);
  END IF;
  IF v_revision <> v_expected THEN
    RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);
  END IF;

  IF v_phase IS NOT NULL THEN
    IF jsonb_typeof(v_phase) IS DISTINCT FROM 'object'
      OR jsonb_typeof(v_phase->'expectedTimerRevision') IS DISTINCT FROM 'number'
      OR (v_phase->>'expectedTimerRevision') !~ '^[0-9]{1,16}$'
      OR jsonb_typeof(v_phase->'number') IS DISTINCT FROM 'number'
      OR (v_phase->>'number') !~ '^[0-9]{1,6}$'
      OR jsonb_typeof(v_phase->'beginnerMode') IS DISTINCT FROM 'boolean' THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PHASE';
    END IF;
    IF coalesce((v_room.timer_state->>'revision')::bigint, 0) <> (v_phase->>'expectedTimerRevision')::bigint THEN
      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);
    END IF;
  END IF;

  IF v_action IS NOT NULL THEN
    IF jsonb_typeof(v_action) IS DISTINCT FROM 'object'
      OR jsonb_typeof(v_action->'requestId') IS DISTINCT FROM 'string'
      OR jsonb_typeof(v_action->'accepted') IS DISTINCT FROM 'boolean'
      OR (v_action ? 'uses' AND (jsonb_typeof(v_action->'uses') IS DISTINCT FROM 'number'
        OR (v_action->>'uses') !~ '^[0-9]{1,9}$')) THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_DECISION';
    END IF;
    v_action_result := public.resolve_room_player_action(p_room_id, v_action->>'requestId',
      v_command_id, (v_action->>'accepted')::boolean, (v_action->>'uses')::integer);
    IF v_action_result->>'status' <> 'resolved' THEN
      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);
    END IF;
  END IF;

  -- Queue submissions may arrive after planning. Preserve every unlisted request
  -- and synchronize against the latest locked queue after any decision.
  IF v_sync IS NOT NULL THEN
    IF jsonb_typeof(v_sync) IS DISTINCT FROM 'object'
      OR jsonb_typeof(v_sync->'removeRequestIds') IS DISTINCT FROM 'array'
      OR jsonb_typeof(v_sync->'powerUses') IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ACTION_SYNC';
    END IF;
    IF jsonb_array_length(v_sync->'removeRequestIds') > 200
      OR (SELECT count(*) FROM jsonb_each(v_sync->'powerUses')) > 100
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_sync->'removeRequestIds') r WHERE jsonb_typeof(r) <> 'string') THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ACTION_SYNC';
    END IF;
    FOR v_role_uses IN SELECT value FROM jsonb_each(v_sync->'powerUses') LOOP
      IF jsonb_typeof(v_role_uses) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ACTION_SYNC'; END IF;
      IF (SELECT count(*) FROM jsonb_each(v_role_uses)) > 100 OR EXISTS (
        SELECT 1 FROM jsonb_each(v_role_uses) u
        WHERE NOT EXISTS (SELECT 1 FROM public.players p WHERE p.id::text = u.key AND p.room_id = p_room_id)
      ) THEN RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ACTION_SYNC'; END IF;
    END LOOP;
    SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id;
    v_action_result := public.sync_room_player_actions(p_room_id,
      coalesce((v_room.player_action_state->>'revision')::bigint, 0),
      ARRAY(SELECT jsonb_array_elements_text(v_sync->'removeRequestIds')), v_sync->'powerUses');
  END IF;

  FOR v_patch IN SELECT value FROM jsonb_array_elements(v_players) LOOP
    IF jsonb_typeof(v_patch) IS DISTINCT FROM 'object' OR jsonb_typeof(v_patch->'id') IS DISTINCT FROM 'string'
      OR v_patch - ARRAY['id', 'is_alive', 'character', 'traveller_state'] <> '{}'::jsonb
      OR NOT (v_patch ? 'is_alive' OR v_patch ? 'character' OR v_patch ? 'traveller_state')
      OR (v_patch ? 'traveller_state' AND (
        jsonb_typeof(v_patch->'traveller_state') IS DISTINCT FROM 'string'
        OR v_patch->>'traveller_state' NOT IN ('placed', 'exiled')))
      OR (v_patch ? 'is_alive' AND jsonb_typeof(v_patch->'is_alive') IS DISTINCT FROM 'boolean')
      OR (v_patch ? 'character' AND jsonb_typeof(v_patch->'character') NOT IN ('string', 'null'))
      OR length(v_patch->>'character') > 4096 THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PLAYER';
    END IF;
    v_player_id := (v_patch->>'id')::uuid;
    UPDATE public.players SET
      is_alive = CASE WHEN v_patch ? 'is_alive' THEN (v_patch->>'is_alive')::boolean ELSE is_alive END,
      character = CASE WHEN v_patch ? 'character' THEN v_patch->>'character' ELSE character END,
      traveller_state = CASE WHEN v_patch ? 'traveller_state' THEN v_patch->>'traveller_state' ELSE traveller_state END
    WHERE id = v_player_id AND room_id = p_room_id AND (NOT v_patch ? 'traveller_state' OR is_traveller);
    IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_PLAYER_NOT_FOUND'; END IF;
  END LOOP;

  IF v_phase IS NOT NULL THEN
    v_timer_result := public.transition_room_timer(p_room_id, 'set_phase',
      (v_phase->>'expectedTimerRevision')::bigint, v_command_id, v_phase->>'phase',
      (v_phase->>'number')::integer, (v_phase->>'beginnerMode')::boolean, NULL);
  END IF;
  IF v_status = 'lobby' THEN
    UPDATE public.players SET character = NULL, is_alive = true, is_ready = false,
      is_traveller = false, traveller_state = NULL, traveller_role = NULL, traveller_alignment = NULL,
      last_seen_at = now() WHERE room_id = p_room_id;
    UPDATE public.rooms SET status = v_status, phase_state = NULL, timer_state = NULL,
      player_action_state = NULL, game_over_state = NULL WHERE id = p_room_id;
  ELSIF v_status IS NOT NULL THEN
    UPDATE public.rooms SET status = v_status, game_over_state = coalesce(v_game_over, game_over_state)
    WHERE id = p_room_id;
  END IF;

  INSERT INTO public.gm_checkpoints(room_id, revision, command_id, checkpoint)
  VALUES (p_room_id, v_expected + 1, v_command_id, v_checkpoint)
  ON CONFLICT (room_id) DO UPDATE SET revision = excluded.revision, command_id = excluded.command_id,
    checkpoint = excluded.checkpoint;
  RETURN jsonb_build_object('status', 'saved', 'revision', v_expected + 1, 'commandId', v_command_id)
    || CASE WHEN v_timer_result IS NULL THEN '{}'::jsonb ELSE v_timer_result - 'changed' - 'serverNowMs' END
    || CASE WHEN v_action_result IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('playerActionState', v_action_result->'state') END;
END;
$$;

-- Preserve the final envelope constraint and its validation state.
ALTER TABLE public.gm_checkpoints ADD CONSTRAINT gm_checkpoints_checkpoint_check
  CHECK (public.is_gameplay_checkpoint(checkpoint)) NOT VALID;

GRANT EXECUTE ON FUNCTION public.get_server_time() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer) TO anon, authenticated;


REVOKE EXECUTE ON FUNCTION public.is_checkpoint_json(jsonb,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_checkpoint_json(jsonb,integer) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.is_gameplay_checkpoint(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_gameplay_checkpoint(jsonb) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.player_action_role(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.player_action_role(text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.read_gm_checkpoint(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_gm_checkpoint(uuid) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.commit_gm_checkpoint(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.commit_gm_checkpoint(uuid,jsonb) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.submit_room_player_action(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_room_player_action(uuid,jsonb) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.resolve_room_player_action(uuid,text,text,boolean,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_room_player_action(uuid,text,text,boolean,integer) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.sync_room_player_actions(uuid,bigint,text[],jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_room_player_actions(uuid,bigint,text[],jsonb) TO anon, authenticated, service_role;
