import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import ip from "ipaddr.js";
import { address, fail, type Input } from "./contract.ts";
let secNext = 0;

export function cookieFor(u: URL, account?: Input["account"]) {
  if (
    !account?.cookie ||
    !/^https:\/\/[a-z0-9-]+\.sites\.hack\.produck\.dev$/.test(u.origin)
  )
    return "";
  return address(account.login_url).origin === u.origin &&
    !/[\r\n]/.test(account.cookie)
    ? account.cookie
    : "";
}
export async function read(
  raw: string,
  b: Input,
  signal: AbortSignal,
  hops = 0,
  origin = "",
  provider = false,
): Promise<string> {
  const u = address(raw);
  if (["www.sec.gov", "data.sec.gov"].includes(u.hostname)) {
    const start = Math.max(Date.now(), secNext);
    secNext = start + 250;
    await new Promise((r) => setTimeout(r, Math.max(0, start - Date.now())));
  }
  if (!origin) origin = u.origin;
  if (
    origin !== u.origin &&
    (origin.endsWith(".sites.hack.produck.dev") ||
      [
        "https://api.search.brave.com",
        "https://www.courtlistener.com",
      ].includes(origin))
  )
    fail("blocked", "Cross-origin provider redirect");
  signal.throwIfAborted();
  if (
    hops > 3 ||
    u.hostname.includes(":") ||
    /^(localhost|.*\.localhost)\.?$/.test(u.hostname)
  )
    fail("blocked", "Destination blocked");
  const records = await lookup(u.hostname, { family: 4, all: true });
  if (
    !records.length ||
    records.some((r) => ip.parse(r.address).range() !== "unicast")
  )
    fail("blocked", "Nonpublic address");
  const cookie = cookieFor(u, b.account);
  const headers: Record<string, string> = {
    "User-Agent": "AgentSearch/1.0",
    Accept: "text/html, application/json, text/plain",
    ...(cookie ? { cookie } : {}),
  };
  if (
    u.origin === "https://api.search.brave.com" &&
    u.pathname === "/res/v1/web/search" &&
    process.env.BRAVE_SEARCH_KEY &&
    b.source === undefined &&
    origin === u.origin &&
    hops === 0 &&
    provider
  )
    headers["X-Subscription-Token"] = process.env.BRAVE_SEARCH_KEY;
  if (
    u.origin === "https://www.courtlistener.com" &&
    u.pathname === "/api/rest/v4/search/" &&
    process.env.COURTLISTENER_TOKEN &&
    origin === u.origin &&
    hops === 0 &&
    provider &&
    b.source === undefined
  )
    headers.Authorization = "Token " + process.env.COURTLISTENER_TOKEN;
  if (
    u.protocol === "https:" &&
    (u.hostname === "www.sec.gov" || u.hostname === "data.sec.gov") &&
    process.env.SEC_CONTACT
  )
    headers["User-Agent"] = "AgentSearch/1.0 " + process.env.SEC_CONTACT;
  const res = await new Promise<http.IncomingMessage>((resolve, reject) => {
    const client = u.protocol === "https:" ? https : http;
    client
      .get(
        u,
        {
          agent: false,
          signal,
          headers,
          family: 4,
          lookup: (_, opts, cb) => cb(null, records[0].address, 4),
        },
        resolve,
      )
      .on("error", reject);
  });
  const status = res.statusCode!;
  if (status >= 300 && status < 400 && res.headers.location) {
    res.destroy();
    return read(
      new URL(res.headers.location, u).href,
      b,
      signal,
      hops + 1,
      origin,
    );
  }
  if (
    status !== 200 ||
    !/(text\/|application\/(json|xhtml))/i.test(
      res.headers["content-type"] || "text/plain",
    )
  ) {
    res.destroy();
    fail(
      status === 404 ? "not_found" : "blocked",
      "Upstream HTTP " + status + " or unsupported format",
    );
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of res) {
    if ((size += chunk.length) > 5_000_000) {
      res.destroy();
      fail("unsupported", "Page exceeds 5 MB");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}
