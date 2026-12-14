import { createClient } from "npm:@supabase/supabase-js@2.57.4"
import { buildCustomerHandler } from "./handler.mjs"

Deno.serve(buildCustomerHandler(createClient, {
  url: Deno.env.get("SUPABASE_URL"),
  anon: Deno.env.get("SUPABASE_ANON_KEY"),
  service: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
}))
