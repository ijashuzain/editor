// Cloudflare Worker that serves editor.is-live.dev from the instabox machine.
//
// instabox routes requests by Host header, so a plain DNS record pointing at
// the machine's URL does not work, and Cloudflare only lets Enterprise plans
// override the Host header with an Origin Rule. This Worker forwards each
// request to the published port instead. See MIGRATION.md, step 7.
//
// Worker settings:
//   INSTABOX_ORIGIN      variable, e.g. https://8080-<machine id>.instabox.tech
//   INSTABOX_PORT_TOKEN  secret, only for a private port (the token after ?_token=)
// Route: editor.is-live.dev/*

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    const origin = new URL(env.INSTABOX_ORIGIN);
    const target = new URL(incoming.pathname + incoming.search, origin);

    const headers = new Headers(request.headers);
    headers.delete("Host");
    headers.delete("Authorization");
    headers.delete("Cookie");
    headers.set("X-Real-IP", request.headers.get("CF-Connecting-IP") || "");
    headers.set("X-Original-Host", incoming.host);
    headers.set("X-Forwarded-Proto", "https");
    if (env.INSTABOX_PORT_TOKEN) {
      headers.set("Authorization", `Bearer ${env.INSTABOX_PORT_TOKEN}`);
    }

    const response = await fetch(target, {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    });

    // Never pass instabox's own port-auth cookie on to visitors.
    const out = new Response(response.body, response);
    out.headers.delete("Set-Cookie");
    return out;
  },
};
