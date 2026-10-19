export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: Record<string, unknown>,
  ) {
    super(message);
  }
}

/** Calls a FoodEx API route and returns its JSON, or throws ApiError with a friendly message. */
export async function api<T = Record<string, unknown>>(
  path: string,
  options: { method?: string; body?: unknown; form?: FormData } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? (options.body !== undefined || options.form ? "POST" : "GET"),
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("No internet connection. Please try again.", 0, {});
  }
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    // Session expired: reloading sends the user to the login screen.
    window.location.reload();
  }
  if (!response.ok) throw new ApiError(data.error ?? "Something went wrong.", response.status, data);
  return data as T;
}
