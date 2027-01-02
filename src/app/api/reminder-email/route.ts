import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";

const reply = (message: string, status = 200) => Response.json({ message }, { status });

export async function POST(request: Request) {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
  if (!url || !key || !GMAIL_USER || !GMAIL_APP_PASSWORD) return reply("Email is not set up in .env.local.", 500);
  const db = createClient(url, key, { auth: { persistSession: false } });

  // Only an admin may send reminders.
  const token = request.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply("Log in again.", 401);
  const { data: me } = await db.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "admin") return reply("Only the admin can do this.", 403);

  const { eventId } = await request.json();
  const { data: event, error: eventError } = await db.from("events").select("title, event_date").eq("id", Number(eventId)).single();
  const { data: regs, error: regError } = await db.from("event_registrations").select("user_id").eq("event_id", Number(eventId));
  if (eventError || regError) return reply((eventError ?? regError)!.message, 500);
  if (!regs.length) return reply("Nobody has registered for this event yet.", 400);

  const { data: people, error } = await db.from("profiles").select("email").in("id", regs.map((r) => r.user_id));
  if (error) return reply(error.message, 500);

  const mail = nodemailer.createTransport({ service: "gmail", auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });
  let sent = 0;
  // One email per person, so nobody sees anyone else's address.
  for (const person of people) {
    try {
      await mail.sendMail({
        from: `IEI × ISTE NITTE <${GMAIL_USER}>`,
        to: person.email,
        subject: `Reminder: ${event.title}`,
        text: `Hello,\n\nThis is a reminder that you are registered for ${event.title}.\nDate: ${event.event_date ?? "To be announced"}\n\nIEI × ISTE NITTE`,
      });
      sent++;
    } catch (e) {
      console.error(e);
    }
  }
  return reply(`Reminder sent to ${sent} of ${people.length} people.`, sent ? 200 : 500);
}