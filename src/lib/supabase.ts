import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { CFG } from "../config";

export function isConfigured(): boolean {
  return (
    Boolean(CFG.supaUrl) &&
    Boolean(CFG.supaKey) &&
    !CFG.supaUrl.includes("XXXX") &&
    CFG.supaKey !== "ANON_KEY"
  );
}

export const supabase: SupabaseClient | null = isConfigured()
  ? createClient(CFG.supaUrl, CFG.supaKey)
  : null;
