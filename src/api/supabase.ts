import { createClient } from '@supabase/supabase-js';

const hash = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.hash.slice(1));
const query = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
export const authCallback = {
  type: hash.get('type') ?? query.get('type'),
  accessToken: hash.get('access_token'),
  error: hash.get('error') ?? query.get('error') ?? hash.get('error_code') ?? query.get('error_code'),
};
export const supabase = createClient(import.meta.env.PUBLIC_SUPABASE_URL, import.meta.env.PUBLIC_SUPABASE_ANON_KEY, { auth: { flowType: 'implicit' } });
