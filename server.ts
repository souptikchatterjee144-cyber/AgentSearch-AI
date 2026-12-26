import http from "node:http";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { find, snapshot, guide } from "./search.ts";
import { read } from "./net.ts";
import { hash, parse } from "./extract.ts";
import { order } from "./evidence.ts";
import { diagnostic, type Trace } from "./trace.ts";
import { address, validate, fail, type Input } from "./contract.ts";
import { documentPage, outlineBudget } from "./archive.ts";
import { failure } from "./providers.ts";
import { research } from "./research.ts";
import { Capacity } from "./capacity.ts";
const capacity = new Capacity();
const finding = new Map<string, ReturnType<typeof find>>();
const pending = new Map<string, Promise<ReturnType<typeof parse>>>();
const searches = new Map<
  string,
  { expires: number; value: Awaited<ReturnType<typeof find>> }
>();
const cache = new Map<
  string,
  { expires: number; page: ReturnType<typeof parse> }
>();
async function pageFor(
  raw: string,
  b: Input,
  signal: AbortSignal,
  trace: Trace,
) {
  const url = address(raw).href,
    key = hash(JSON.stringify([url, b.account]));
  let entry = cache.get(key);
  if (!entry || entry.expires < Date.now()) {
    const existing = pending.get(key);
    if (existing) {
      trace("reused", url, "in-flight page");
      return existing;
    }
    const promise = (async () => {
      const page = documentPage(
        url,
        url === guide && snapshot ? snapshot : await read(url, b, signal),
      );
      if (url === guide && snapshot)
        page.warnings.push({
          code: "other",
          detail: "Local indexed snapshot. Freshness unknown.",
        });
      if (cache.size >= 24) cache.delete(cache.keys().next().value!);
      cache.set(key, { expires: Date.now() + 120000, page });
      trace("inspected", url, "parsed", {
        slices: page.slices.length,
        warnings: page.warnings.map((w) => w.code).join(","),
      });
      return page;
    })();
    pending.set(key, promise);
    try {
      return await promise;
    } finally {
      pending.delete(key);
    }
  } else
    trace("inspected", url, "cache hit", { slices: entry.page.slices.length });
  return entry.page;
}
async function run(path: string, b: Input, signal: AbortSignal, trace: Trace) {
  if (path === "/research" && b) b = { role: null, freshness: null, ...b };
  validate(path === "/research" ? "/find" : path, b);
  const url =
    path === "/find"
      ? b.source?.search_url || "https://en.wikipedia.org"
      : b.url;
  try {
    if (path === "/research") {
      const budget = AbortSignal.any([signal, AbortSignal.timeout(14500)]);
      return await research(
        b.query,
        async (query) =>
          (await find({ ...b, query }, budget, undefined, trace)).results,
        (u) => pageFor(u, b, budget, trace),
        trace,
        budget,
      );
    }
    if (path === "/find") {
      const key = hash(JSON.stringify(b));
      const hit = searches.get(key);
      if (hit && hit.expires > Date.now()) {
        for (const r of hit.value.results)
          trace("returned", r.url, "query cache");
        return hit.value;
      }
      const shared = finding.get(key);
      if (shared) {
        trace("reused", url, "in-flight discovery");
        return await shared;
      }
      const parts = !b.source?.search_url
        ? b.query
            .split(/\s+(?:and|when|while|whose)\s+/i)
            .map((s) => s.trim())
            .filter((s) => s.split(/\s+/).length >= 2)
        : [];
      const task =
        parts.length >= 2
          ? Promise.all([
              find(b, signal, (u, s) => pageFor(u, b, s, trace), trace),
              ...parts
                .slice(0, 2)
                .map((q) =>
                  find(
                    { ...b, query: q },
                    signal,
                    (u, s) => pageFor(u, b, s, trace),
                    trace,
                  ).catch(() => ({ results: [] })),
                ),
            ]).then(([main, ...subs]) => {
              const seen = new Set<string>();
              const results = [];
              for (const r of [
                ...main.results.slice(0, 2),
                ...subs.flatMap((s) => s.results.slice(0, 2)),
                ...main.results,
              ]) {
                if (seen.has(r.url)) continue;
                seen.add(r.url);
                results.push(r);
                if (results.length >= 6) break;
              }
              return { results };
            })
          : find(b, signal, (u, s) => pageFor(u, b, s, trace), trace);
      finding.set(key, task);
      const found = await task.finally(() => finding.delete(key));
      for (const result of found.results)
        trace("returned", result.url, "source");
      if (!found.results.length) trace("rejected", url, "no candidates");
      else {
        if (searches.size >= 64) searches.delete(searches.keys().next().value!);
        searches.set(key, { expires: Date.now() + 60000, value: found });
      }
      return found;
    }
    const entry = { page: await pageFor(url, b, signal, trace) };
    const { slices, date } = entry.page;
    const warnings = [...entry.page.warnings];
    if (path === "/inspect") {
      const sorted = order(slices, b.query);
      const outline = outlineBudget(sorted);
      if (outline.length < sorted.length)
        warnings.push({
          code: "partial",
          detail:
            "Ranked outline limited for context budget. Refine the inspection query for additional sections.",
        });
      if (sorted.some((x) => x.phase === "future" || x.phase === "past"))
        warnings.push({
          code: "outdated",
          detail:
            "Some date clauses fall outside the requested date. Check amendments and exceptions.",
        });
      while (Buffer.byteLength(JSON.stringify({ outline, warnings })) > 65000)
        outline.pop();
      trace("outline", url, "query ranking", {
        count: outline.length,
        first: outline[0]?.slice_id || "",
        phase: sorted[0]?.phase || "unknown",
      });
      return { outline, warnings };
    }
    const s = slices.find((x) => x.slice_id === b.slice_id);
    if (!s) fail("not_found", "Unknown or changed slice. Inspect again.");
    trace("opened", url, s.kind, { slice: s.slice_id, tokens: s.tokens });
    return {
      slice_id: s.slice_id,
      kind: s.kind,
      content: s.content,
      date,
      warnings,
    };
  } catch (e: any) {
    trace("rejected", url, failure(e));
    throw e;
  }
}
const isProd = Boolean(process.env.RENDER || process.env.HOST === "0.0.0.0");
const rateMap = new Map<string, { count: number; reset: number }>();
function checkRate(ip: string) {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || entry.reset <= now) {
    if (rateMap.size >= 500) rateMap.delete(rateMap.keys().next().value!);
    rateMap.set(ip, { count: 1, reset: now + 60000 });
    return;
  }
  if (++entry.count > 30)
    fail("blocked", "Rate limit exceeded. Wait a minute and retry.");
}
let port = Number(process.env.PORT || 8787);
const server = http
  .createServer(
    {
      headersTimeout: 5000,
      requestTimeout: 10000,
      connectionsCheckingInterval: 1000,
    },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Type", "application/json");
      let acquired = false;
      const start = Date.now();
      let trace: Trace = () => {};
      const controller = new AbortController();
      let timer: NodeJS.Timeout | undefined;
      try {
        const host = req.headers.host || "";
        const allowedHost = isProd
          ? /^[a-z0-9.-]+\.onrender\.com(?::\d+)?$/i.test(host) ||
            ["127.0.0.1:" + port, "localhost:" + port].includes(host)
          : ["127.0.0.1:" + port, "localhost:" + port].includes(host);
        if (
          !allowedHost ||
          (req.headers.origin &&
            req.headers.origin !== "http://" + host &&
            (!isProd || req.headers.origin !== "https://" + host))
        )
          fail("blocked", "Request denied or busy");
        if (req.method === "GET" && req.url === "/") {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          const nonce = randomBytes(18).toString("base64");
          res.setHeader(
            "Content-Security-Policy",
            "default-src 'none'; connect-src 'self'; style-src 'nonce-" +
              nonce +
              "'; script-src 'nonce-" +
              nonce +
              "'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
          );
          res.end(
            readFileSync("index.html", "utf8").replace(
              /<(style|script)>/g,
              '<$1 nonce="' + nonce + '">',
            ),
          );
          return;
        }
        if (
          req.method !== "POST" ||
          !["/find", "/inspect", "/open", "/research"].includes(req.url!) ||
          !/^application\/json(?:\s*;|$)/i.test(
            req.headers["content-type"] || "",
          )
        )
          fail("unsupported", "Use JSON POST");
        trace = diagnostic(req.url!);
        if (isProd) {
          const ip = String(
            req.headers["x-forwarded-for"] || req.socket.remoteAddress || "anon",
          )
            .split(",")[0]
            .trim();
          checkRate(ip);
        }
        const chunks: Buffer[] = [];
        if (Number(req.headers["content-length"]) > 65536)
          fail("unsupported", "Request too large");
        let n = 0;
        for await (const c of req) {
          if ((n += c.length) > 65536) fail("unsupported", "Request too large");
          chunks.push(c);
        }
        let b;
        try {
          b = JSON.parse(Buffer.concat(chunks).toString());
        } catch {
          fail("unsupported", "Malformed JSON");
        }
        const queued = Date.now();
        timer = setTimeout(
          () => controller.abort(),
          Math.max(1, 17000 - (queued - start)),
        );
        await capacity.acquire(controller.signal);
        acquired = true;
        trace("admitted", "", "capacity", { queueMs: Date.now() - queued });
        const result = await Promise.race([
          run(req.url!, b, controller.signal, trace),
          new Promise((_, reject) => {
            controller.signal.addEventListener(
              "abort",
              () => reject(controller.signal.reason),
              { once: true },
            );
          }),
        ]);
        const json = JSON.stringify(result);
        if (Buffer.byteLength(json) > (req.url === "/open" ? 262144 : 65536))
          fail("unsupported", "Response too large");
        trace("response", "", "success", {
          ms: Date.now() - start,
          bytes: Buffer.byteLength(json),
        });
        res.end(json);
      } catch (e: any) {
        trace(
          "response",
          "",
          controller.signal.aborted ? "timeout" : failure(e),
          { ms: Date.now() - start },
        );
        res.end(
          JSON.stringify({
            error: e?.publicError
              ? { code: e.code, message: e.message }
              : { code: "internal", message: "Retrieval failed or timed out" },
          }),
        );
      } finally {
        clearTimeout(timer);
        if (acquired) capacity.release();
      }
    },
  )
  .listen(port, isProd ? "0.0.0.0" : "127.0.0.1", () => {
    const address = server.address();
    if (address && typeof address !== "string") port = address.port;
    console.log("http://" + (isProd ? "0.0.0.0" : "127.0.0.1") + ":" + port);
  });
