/**
 * Calls to the Django API (apps/api). Signs in with the API's session cookie, so every request
 * sends credentials, and every POST sends the CSRF token the API hands out.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  /** 0: no answer (offline, API down). */
  constructor(readonly status: number, readonly body: Record<string, unknown> = {}) {
    super(typeof body.detail === "string" ? body.detail : `API ${status}`);
  }

  /** `{code}` from the API, e.g. "locked", "status_changed". */
  get code() {
    return typeof this.body.code === "string" ? this.body.code : undefined;
  }
}

let csrf: Promise<string> | null = null;

function csrfToken() {
  csrf ??= request<{ csrf_token: string }>("/api/backoffice/auth/csrf/").then((r) => r.csrf_token);
  csrf.catch(() => { csrf = null; });
  return csrf;
}

/** Django gives a new CSRF token on sign-in and sign-out: fetch it again next time. */
export const forgetCsrfToken = () => { csrf = null; };

const unauthorized = new Set<() => void>();
/** Called when the session has ended (401), so the page can send the user to sign in again. */
export function onUnauthorized(listener: () => void) {
  unauthorized.add(listener);
  return () => { unauthorized.delete(listener); };
}

type Query = Record<string, string | number | string[] | undefined>;

async function request<T>(path: string, init: RequestInit = {}, query?: Query): Promise<T> {
  const url = new URL(path, API_URL);
  for (const [key, value] of Object.entries(query ?? {})) {
    for (const v of Array.isArray(value) ? value : [value]) if (v !== undefined && v !== "") url.searchParams.append(key, String(v));
  }
  let res: Response;
  try {
    // no-store: an older answer the browser kept (a 410 is cacheable) must not stand in for the API.
    res = await fetch(url, { ...init, credentials: "include", cache: "no-store" });
  } catch {
    throw new ApiError(0);
  }
  const body = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export function get<T>(path: string, query?: Query) {
  return request<T>(path, {}, query).catch((e) => {
    if (e instanceof ApiError && e.status === 401) unauthorized.forEach((l) => l());
    throw e;
  });
}

export const post = <T>(path: string, data: unknown = {}) => write<T>("POST", path, data);
export const patch = <T>(path: string, data: unknown) => write<T>("PATCH", path, data);
export const del = (path: string) => write<void>("DELETE", path);

async function write<T>(method: string, path: string, data?: unknown): Promise<T> {
  const send = async () =>
    request<T>(path, {
      method,
      headers: { "Content-Type": "application/json", "X-CSRFToken": await csrfToken() },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  try {
    return await send();
  } catch (e) {
    // A token from before sign-in or sign-out: get a fresh one and try once more.
    if (e instanceof ApiError && e.status === 403 && /CSRF/i.test(e.message)) {
      forgetCsrfToken();
      return send();
    }
    if (e instanceof ApiError && e.status === 401) unauthorized.forEach((l) => l());
    throw e;
  }
}
