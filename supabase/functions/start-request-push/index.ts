import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (request) => {
  const secret = Deno.env.get("STOREFRONT_EMAIL_WORKER_SECRET");
  if (request.method !== "POST" || !secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return new Response(null, { status: 403 });
  }
  const token = Deno.env.get("PUSHOVER_APP_TOKEN");
  const user = Deno.env.get("PUSHOVER_USER_KEY");
  if (!token || !user) return new Response("Push configuration missing", { status: 503 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  for (let i = 0; i < 10; i++) {
    const { data, error } = await db.rpc("claim_start_request_push");
    if (error) return new Response("Queue unavailable", { status: 503 });
    const job = data?.[0];
    if (!job) break;

    let receipt: string | undefined;
    try {
      const res = await fetch("https://api.pushover.net/1/messages.json", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        body: new URLSearchParams({ token, user, title: "RE IMAGE · Start With Us", message: job.body })
      });
      if (res.ok) {
        const result = await res.json();
        if (result.status === 1) receipt = result.request;
      }
    } catch {
      // A missing provider acknowledgement leaves the job eligible for retry.
    }
    const delayMinutes = Math.min(360, 2 ** Math.min(job.attempt, 9));
    const update = receipt
      ? { sent_at: new Date().toISOString(), provider_receipt: receipt, message: null }
      : { available_at: new Date(Date.now() + delayMinutes * 60000).toISOString() };
    const result = await db.from("start_request_push_queue").update(update)
      .eq("request_id", job.job).eq("attempts", job.attempt);
    if (result.error || !receipt) return new Response("Delivery pending", { status: 503 });
  }
  return new Response(null, { status: 204 });
});
