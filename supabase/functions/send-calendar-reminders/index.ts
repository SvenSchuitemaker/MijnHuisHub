import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

// Native push has been retired. Do not mark reminders as delivered.
serve(() => new Response(JSON.stringify({ enabled: false, sent: 0, message: "Web Push is nog niet ingericht." }), { headers: { "Content-Type": "application/json" } }));
