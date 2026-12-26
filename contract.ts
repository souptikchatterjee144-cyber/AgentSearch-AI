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
    u.port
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
    (path != "/open" && !str(b.query)) ||
    (path != "/find" && !str(b.url, 4096)) ||
    (path === "/open" && !str(b.slice_id, 200)) ||
    (b.role != null && !str(b.role)) ||
    (b.source != null && !str(b.source.search_url, 4096)) ||
    (b.freshness != null && (!Number.isSafeInteger(age) || !(age! > 0))) ||
    (b.account != null &&
      !(["username", "password", "login_url", "cookie"] as const).every(
        (k) => typeof b.account![k] === "string",
      ))
  )
    fail("unsupported", "Invalid agent-search/1 request");
}
