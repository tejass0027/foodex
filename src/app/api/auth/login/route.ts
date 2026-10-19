import { checkPassword, startSession, type Role } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api";

export async function POST(request: Request) {
  const { role, password } = await readJson<{ role: Role; password: string }>(request);
  if (role !== "staff" && role !== "admin") return jsonError("Unknown login type.");
  if (!process.env.SESSION_SECRET || !(role === "admin" ? process.env.ADMIN_PASSWORD : process.env.STAFF_PASSWORD)) {
    return jsonError("Passwords are not set up yet. Fill in .env.local (see README).", 500);
  }
  if (!checkPassword(role, String(password ?? ""))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return jsonError("Wrong password.", 401);
  }
  await startSession(role);
  return Response.json({ ok: true });
}
