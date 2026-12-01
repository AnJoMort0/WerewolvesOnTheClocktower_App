import { createClient } from '@supabase/supabase-js';
import { createLanClient, type GameTransport } from '@/integrations/lan/client';
import { getLanConfig } from '@/lib/lanMode';
import type { Database } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

function createHostedClient() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY.");
  }
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage: localStorage,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

// The Windows kit statically drops the hosted client. Hosted development and
// built app previews can still use the adapter when served by a LAN launcher.
export const supabase: GameTransport = import.meta.env.MODE === "lan" || getLanConfig()
  ? createLanClient() : createHostedClient();
