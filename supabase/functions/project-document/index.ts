import { createClient } from "npm:@supabase/supabase-js@2";
import { pdfAttachment } from "../storefront-email/document-pdf.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "private, no-store",
};
Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return new Response(null, { status: 405, headers });
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return new Response(null, { status: 401, headers });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: { user } } = await db.auth.getUser(authorization.slice(7));
  if (!user) return new Response(null, { status: 401, headers });
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== "string" || typeof body?.orderId !== "string") {
    return new Response(null, { status: 400, headers });
  }
  // The same order ownership policy controls both the document list and its PDF.
  const { data, error } = await db.from("system_documents").select("title,html")
    .eq("id", body.id).eq("order_id", body.orderId).maybeSingle();
  if (error) return new Response(null, { status: 400, headers });
  if (!data) return new Response(null, { status: 404, headers });
  const file = await pdfAttachment(data.title, data.html);
  return new Response(Uint8Array.from(atob(file.content), c => c.charCodeAt(0)), {
    headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": "attachment" },
  });
});
