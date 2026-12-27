import { CODE_ALPHABET, CODE_LENGTH, joinSchema, roomCodeSchema } from "../shared/protocol.ts";

export { GameRoom } from "./GameRoom.ts";

const MAX_BODY_BYTES = 1000;
const TOO_MANY = "Too many requests. Wait a minute and try again.";
const NO_ROOM = "There is no room with that code.";

/**
 * POST /api/rooms              create a room, body { name }
 * GET  /api/rooms/:code        does it exist, and is this browser in it?
 * POST /api/rooms/:code/join   body { name }
 * GET  /api/rooms/:code/socket WebSocket
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const [, , resource, code, action, ...extra] = url.pathname.split("/");
    const route = `${request.method} ${code === undefined ? "" : ":code"}${action === undefined ? "" : `/${action}`}`;
    if (resource !== "rooms" || extra.length > 0) return fail(404, "Not found.");

    // Limits are per address and minute. They are generous because a group may share one address.
    const key = request.headers.get("cf-connecting-ip") ?? "";
    if (!(await env.API_LIMIT.limit({ key })).success) return fail(429, TOO_MANY);

    if (route === "POST ") {
      if (!(await env.CREATE_LIMIT.limit({ key })).success) return fail(429, TOO_MANY);
      const name = await readName(request);
      if (name === null) return fail(400, "Enter a name of up to 20 characters.");
      for (let attempt = 0; attempt < 5; attempt++) {
        const newCode = randomCode();
        const token = await env.ROOMS.getByName(newCode).create(newCode, name);
        if (token) return joined(url, newCode, token);
      }
      return fail(503, "Could not create a room. Please try again.");
    }

    if (!roomCodeSchema.safeParse(code).success) return fail(404, NO_ROOM);
    const room = env.ROOMS.getByName(code!);
    const session = readSession(request);

    if (route === "GET :code") {
      const status = await room.status(session);
      return status ? Response.json(status) : fail(404, NO_ROOM);
    }
    if (route === "POST :code/join") {
      const name = await readName(request);
      if (name === null) return fail(400, "Enter a name of up to 20 characters.");
      const result = await room.join(name, session);
      return "token" in result ? joined(url, code!, result.token) : fail(result.status, result.error);
    }
    if (route === "GET :code/socket") {
      if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return fail(426, "Expected a WebSocket.");
      const headers = new Headers(request.headers);
      // Cloudflare hides headers with "token" in the name from its logs.
      headers.set("x-session-token", session ?? "");
      return room.fetch(new Request(request, { headers }));
    }
    return fail(404, "Not found.");
  },
} satisfies ExportedHandler<Env>;

function fail(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/** The session lives in a cookie page scripts cannot read, sent only to this room's API. */
function joined(url: URL, code: string, token: string): Response {
  const secure = url.protocol === "https:" ? "; Secure" : "";
  const cookie = `session=${token}; Path=/api/rooms/${code}; Max-Age=604800; HttpOnly; SameSite=Strict${secure}`;
  return Response.json({ code }, { headers: { "set-cookie": cookie } });
}

function readSession(request: Request): string | undefined {
  return /(?:^|; )session=([^;]+)/.exec(request.headers.get("cookie") ?? "")?.[1];
}

async function readName(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? Infinity) > MAX_BODY_BYTES) return null;
  const body = await request.json().catch(() => null);
  return joinSchema.safeParse(body).data?.name ?? null;
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}
