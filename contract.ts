import ip from "ipaddr.js";
export function isPublicV4(value: string) {
  return (
    ip.IPv4.isValid(value) &&
    ip.parse(value).range() === "unicast" &&
    value !== "168.63.129.16"
  );
}
export type Input = {
  contract: "agent-search/1";
  query: string;
  role?: string | null;
  freshness?: { max_age_days: number } | null;
  source?: { search_url: string };
  url: string;
  slice_id: string;
  account?: {
    username: string;
    password: string;
    login_url: string;
    cookie: string;
  };
};
export function fail(code: string, message: string): never {
  throw { code, message, publicError: true };
}
export function address(raw: string) {
  if (
    typeof raw !== "string" ||
    !/^(?:https?):\/\//i.test(raw) ||
    /[\x00-\x20\\]/.test(raw)
  )
    fail("blocked", "Only absolute HTTP(S) URLs allowed");
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return fail("unsupported", "Invalid URL");
  }
  if (
    raw.length > 4096 ||
    !/^https?:$/.test(u.protocol) ||
    u.username ||
    u.password ||
    u.port ||
    u.hostname.includes(":") ||
    /(?:^|\.)(localhost|local|internal|home\.arpa)\.?$/i.test(u.hostname) ||
    (ip.IPv4.isValid(u.hostname) && !isPublicV4(u.hostname))
  )
    fail("blocked", "Only standard public HTTP(S) URLs allowed");
  return u;
}
export function validate(path: string, b: Input) {
  const str = (x: unknown, n = 3000) =>
    typeof x === "string" && x.trim() && x.length <= n;
  const age = b?.freshness?.max_age_days;
  if (
    b?.contract !== "agent-search/1" ||
    (path === "/find" &&
      (!Object.hasOwn(b, "role") || !Object.hasOwn(b, "freshness"))) ||
    (path != "/open" && !str(b.query)) ||
    (path != "/find" && !str(b.url, 4096)) ||
    (path === "/open" && !str(b.slice_id, 200)) ||
    (b.role != null && (typeof b.role !== "string" || b.role.length > 3000)) ||
    (b.source != null && !str(b.source.search_url, 4096)) ||
    (b.freshness != null && (!Number.isSafeInteger(age) || !(age! > 0))) ||
    (b.account != null &&
      !(["username", "password", "login_url", "cookie"] as const).every(
        (k) => typeof b.account![k] === "string",
      ))
  )
    fail("unsupported", "Invalid agent-search/1 request");
  if (path === "/inspect" || path === "/open") address(b.url);
  if (b.source) address(b.source.search_url);
}
