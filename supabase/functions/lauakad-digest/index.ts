// Push summaries to Jakob's phone through ntfy.sh (free app, no account).
//   POST ?mode=digest            daily summary (called by the GitHub workflow .github/workflows/digest.yml)
//   POST with a database row     "new group" ping (called by the trigger in 20261213000000_activity_digest.sql)
// Secrets: LAUAKAD_MCP_KEY (same private key as the MCP server), NTFY_TOPIC (a long secret topic name).
import { activity, digestText } from "../lauakad-mcp/activity.ts";

const sha = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const authorised = async (req: Request) => {
  const secret = Deno.env.get("LAUAKAD_MCP_KEY");
  if (!secret || secret.length < 24) return false;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || new URL(req.url).searchParams.get("key") || "";
  const [a, b] = await Promise.all([sha(given), sha(secret)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
};

const push = async (title: string, message: string, tags: string) => {
  const topic = Deno.env.get("NTFY_TOPIC");
  if (!topic) throw new Error("NTFY_TOPIC not set");
  const res = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
    method: "POST",
    headers: { Title: encodeURIComponent(title), Tags: tags, "Content-Type": "text/plain; charset=utf-8" },
    body: message,
  });
  if (!res.ok) throw new Error(`ntfy failed (${res.status})`);
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  if (!(await authorised(req))) return new Response("Unauthorized", { status: 401 });
  try {
    const mode = new URL(req.url).searchParams.get("mode");
    if (mode === "digest") {
      await push("Lauakad: viimased 24 h", digestText(await activity(1)), "chart_with_upwards_trend");
    } else {
      // new group ping: only the event name, never anything about who
      const a = await activity(1);
      await push("Uus grupp Lauakadas 🎉", `Gruppe kokku: ${a.groups_total}`, "tada");
    }
    return new Response("ok");
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });
  }
});
