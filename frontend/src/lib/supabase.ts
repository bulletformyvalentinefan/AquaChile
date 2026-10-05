// Cliente Supabase opcional. En MVP (Parcial 2) el modo por defecto es
// "fixtures" (offline). Si VITE_DATA_MODE=supabase y hay credenciales,
// la capa api.ts lee de Supabase; si no, cae a fixtures sin romper.
//
// Seguridad: solo se usan variables públicas VITE_*. La anon key no se
// commitea (.env.local). RLS productiva queda para fase final (ERS §1.3).

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const mode = (import.meta.env.VITE_DATA_MODE as string | undefined) ?? 'fixtures';

export const dataMode: 'fixtures' | 'supabase' = mode === 'supabase' ? 'supabase' : 'fixtures';

export const supabase: SupabaseClient | null =
  dataMode === 'supabase' && url && anon && !url.includes('<') ? createClient(url, anon) : null;
