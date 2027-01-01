import { createClient } from "@supabase/supabase-js";

const reply = (message: string, status = 200) => Response.json({ message }, { status });

export async function POST(request: Request) {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !key) return reply("Supabase keys are missing in .env.local.", 500);
  const db = createClient(url, key, { auth: { persistSession: false } });

  const token = request.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply("Log in again.", 401);
  const role = async (id: string) => (await db.from("profiles").select("role").eq("id", id).single()).data?.role;
  if ((await role(user.id)) !== "admin") return reply("Only the admin can do this.", 403);

  const { id, action } = await request.json();
  if ((await role(String(id))) !== "member") return reply("That account cannot be changed.", 400);

  if (action === "remove") {
    const { error } = await db.auth.admin.deleteUser(id);
    return error ? reply(error.message, 500) : reply("Account removed.");
  }
  const changes: Record<string, object> = {
    member: { membership: "member" },
    "non-member": { membership: "non-member" },
    disable: { disabled: true },
    enable: { disabled: false },
  };
  if (!changes[action]) return reply("Unknown action.", 400);
  if (action === "disable" || action === "enable") {
    // A ban also blocks logging in.
    const { error } = await db.auth.admin.updateUserById(id, { ban_duration: action === "disable" ? "876000h" : "none" });
    if (error) return reply(error.message, 500);
  }
  const { error } = await db.from("profiles").update(changes[action]).eq("id", id);
  return error ? reply(error.message, 500) : reply("Saved.");
}
