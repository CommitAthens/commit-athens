/** Small fetch helpers for the browser side. */

export type ApiError = { status: number; error: string; message: string };

export async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: ApiError = {
      status: res.status,
      error: data.error ?? "server_error",
      message: data.message ?? "Something went wrong. Please try again.",
    };
    throw err;
  }
  return data as T;
}

export function isApiError(e: unknown): e is ApiError {
  return typeof e === "object" && e !== null && "status" in e && "message" in e;
}

export function errorMessage(e: unknown): string {
  return isApiError(e) ? e.message : "Couldn't reach the server. Check your connection.";
}
