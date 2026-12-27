/** Returns the parsed reply, or throws an Error whose message can be shown to the player. */
export async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new Error("Could not reach the server. Check your connection.");
  });
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(reply.error ?? "Something went wrong. Please try again.");
  return reply;
}
