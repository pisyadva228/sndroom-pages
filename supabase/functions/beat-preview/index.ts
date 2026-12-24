import { servePreview } from './serve.mjs';

Deno.serve((request: Request) => servePreview(request, {
  base: Deno.env.get('SUPABASE_URL')!,
  anon: Deno.env.get('SUPABASE_ANON_KEY')!,
  key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}));
