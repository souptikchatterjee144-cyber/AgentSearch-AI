import { appendFileSync, statSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { hash } from "./extract.ts";
export type Trace = (
  action: string,
  url: string,
  reason: string,
  details?: Record<string, number | string | boolean>,
) => void;
export const silent: Trace = () => {};
export function sourceId(raw: string) {
  try {
    const u = new URL(raw);
    return {
      host: u.hostname.endsWith(".sites.hack.produck.dev")
        ? "benchmark"
        : u.hostname,
      source: hash(u.origin + u.pathname + u.search),
    };
  } catch {
    return { host: "invalid", source: "invalid" };
  }
}
export function diagnostic(route: string): Trace {
  if (process.env.AGENT_TRACE !== "1") return silent;
  const request = randomUUID();
  return (action, url, reason, details) => {
    try {
      if (
        (statSync("diagnostics.local", { throwIfNoEntry: false })?.size ?? 0) >
        5_000_000
      )
        return;
      appendFileSync(
        "diagnostics.local",
        JSON.stringify({
          at: new Date().toISOString(),
          request,
          route,
          action,
          ...sourceId(url),
          reason,
          ...details,
        }) + "\n",
      );
    } catch {
      /* Logging cannot break a retrieval. */
    }
  };
}
