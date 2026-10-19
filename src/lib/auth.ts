import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// Two simple roles: "staff" (counter + kitchen) and "admin" (everything).
export type Role = "staff" | "admin";

const COOKIE_NAME = "foodex_session";
const SESSION_HOURS = 14;

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 16) {
    throw new Error("SESSION_SECRET must be set in .env.local (at least 16 characters).");
  }
  return value;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function sameText(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(role: Role, password: string): boolean {
  const expected = role === "admin" ? process.env.ADMIN_PASSWORD : process.env.STAFF_PASSWORD;
  return Boolean(expected) && sameText(password, expected!);
}

export async function startSession(role: Role): Promise<void> {
  const expires = Date.now() + SESSION_HOURS * 3600_000;
  const payload = Buffer.from(JSON.stringify({ role, expires })).toString("base64url");
  (await cookies()).set(COOKIE_NAME, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}

export async function currentRole(): Promise<Role | null> {
  const raw = (await cookies()).get(COOKIE_NAME)?.value;
  if (!raw) return null;
  const [payload, signature] = raw.split(".");
  if (!payload || !signature || !sameText(signature, sign(payload))) return null;
  try {
    const { role, expires } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof expires !== "number" || expires < Date.now()) return null;
    return role === "admin" || role === "staff" ? role : null;
  } catch {
    return null;
  }
}

/** Admins can also use the staff screens. */
export function allows(role: Role | null, needed: Role): boolean {
  return role === "admin" || role === needed;
}

/** For pages: send the visitor to the login screen if they lack the role. */
export async function requirePageRole(needed: Role, returnTo: string): Promise<Role> {
  const role = await currentRole();
  if (!allows(role, needed)) {
    redirect(`/login?role=${needed}&next=${encodeURIComponent(returnTo)}`);
  }
  return role!;
}

/** For API routes: returns an error response if the caller lacks the role. */
export async function requireApiRole(needed: Role): Promise<Response | null> {
  const role = await currentRole();
  if (allows(role, needed)) return null;
  return Response.json({ error: "Please log in again." }, { status: 401 });
}
