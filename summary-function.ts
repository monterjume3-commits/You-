import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data } = await sb.auth.getUser(req.headers.get("Authorization")?.replace("Bearer ", "") ?? "");
  if (!data.user) return new Response("unauthorized", { status: 401, headers: cors });
  const body = (await req.text()).slice(0, 5000);
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 700, messages: [{ role: "user", content: "สรุปการใช้เงินเดือนนี้เป็นภาษาไทยสั้นๆ และแนะหมวดที่ลดได้ จากข้อมูล: " + body }] }),
  });
  if (!r.ok) return new Response("AI error", { status: 502, headers: cors });
  const j = await r.json();
  const text = j.content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
  return Response.json({ text }, { headers: cors });
});
