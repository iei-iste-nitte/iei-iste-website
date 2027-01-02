import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";

const reply = (message: string, status = 200) => Response.json({ message }, { status });

export async function POST(request: Request) {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
  if (!url || !key || !GMAIL_USER || !GMAIL_APP_PASSWORD) return reply("Email is not set up in .env.local.", 500);
  const db = createClient(url, key, { auth: { persistSession: false } });

  const token = request.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  const { data: { user } } = await db.auth.getUser(token);
  if (!user?.email) return reply("Log in again.", 401);

  const { eventId } = await request.json();
  // Send only if this user is really registered for this event.
  const { data: reg } = await db.from("event_registrations").select("event_id").eq("user_id", user.id).eq("event_id", Number(eventId)).maybeSingle();
  const { data: event } = await db.from("events").select("title, event_date").eq("id", Number(eventId)).maybeSingle();
  if (!reg || !event) return reply("Registration not found.", 404);

  try {
    const mail = nodemailer.createTransport({ service: "gmail", auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });
    await mail.sendMail({
      from: `IEI × ISTE NITTE <${GMAIL_USER}>`,
      to: user.email,
      subject: `You are registered for ${event.title}`,
      text: `Hello,\n\nYou are registered for ${event.title}.\nDate: ${event.event_date ?? "To be announced"}\n\nIEI × ISTE NITTE`,
    });
  } catch {
    return reply("Could not send the email.", 500);
  }
  return reply("Confirmation email sent.");
}