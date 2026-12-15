/** POST: signs the current merchant out by deleting the session cookie. Anyone may call it. */
import { signOut } from "@/lib/session";

export async function POST() {
  await signOut();
  return Response.json({ ok: true });
}
