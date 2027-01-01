import { createHash, randomInt } from "crypto";
import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";

const reply = (message: string, status = 200) => Response.json({ message }, { status });
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

export async function POST(request: Request) {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
  if (!url || !key || !GMAIL_USER || !GMAIL_APP_PASSWORD) return reply("College email verification is not set up in .env.local.", 500);
  const db = createClient(url, key, { auth: { persistSession: false } });

  const token = request.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply("Log in again.", 401);

  const body = await request.json();
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!/^[^\s@%_\\]+(_[^\s@%\\]*)*@[^\s@%_\\]+\.[^\s@%_\\]+$/.test(email)) return reply("Enter a valid college email.", 400);
  const { data: taken, error: takenError } = await db.rpc("taken_details", {
    p_usn: String(body.usn ?? ""), p_phone: String(body.phone ?? ""), p_college_email: email, p_me: user.id,
  });
  if (takenError) return reply("Run supabase/admin.sql in Supabase.", 500);
  if (taken.length) {
    const what = taken[0] === "usn" ? "USN" : taken[0] === "phone" ? "phone number" : "college email";
    return reply(`An account with this ${what} already exists.`, 409);
  }
  const { data: old } = await db.from("college_otps").select("*").eq("user_id", user.id).maybeSingle();

  if (body.action === "send") {
    if (old && Date.now() - Date.parse(old.sent_at) < 60_000) return reply("Wait a minute before asking for a new code.", 429);
    const code = String(randomInt(100000, 1000000));
    const { error } = await db.from("college_otps").upsert({ user_id: user.id, email, code_hash: hash(code), attempts: 0, sent_at: new Date().toISOString() });
    if (error) return reply("Run supabase/verification.sql in Supabase.", 500);
    try {
      const mail = nodemailer.createTransport({ service: "gmail", auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });
      await mail.sendMail({
        from: `IEI × ISTE NITTE <${GMAIL_USER}>`,
        to: email,
        subject: `${code} is your college email code`,
        text: `Your verification code is ${code}. It expires in 10 minutes.`,
        html: `<div style="background:#f1f3f8;padding:32px 12px;font-family:Arial,sans-serif">
  <div style="max-width:440px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">
    <div style="background:#070914;color:#ffffff;padding:22px;text-align:center;font-size:20px;font-weight:bold">IEI <span style="color:#9062f6">×</span> ISTE NITTE</div>
    <div style="padding:28px;text-align:center;color:#33384d">
      <h1 style="font-size:20px;margin:0 0 8px">Verify your college email</h1>
      <p style="margin:0 0 20px">Enter this code on the website.</p>
      <div style="background:#eef0ff;border:1px dashed #7b6cf6;border-radius:10px;padding:18px;font-size:34px;font-weight:bold;letter-spacing:8px;color:#1b1f3a;-webkit-user-select:all;user-select:all">${code}</div>
      <p style="font-size:13px;color:#6b7086;margin:20px 0 0">Select the code to copy it. It expires in 10 minutes.<br>If you did not ask for this, ignore this email.</p>
    </div>
  </div>
</div>`,
      });
    } catch {
      return reply("Could not send the email. Check the Gmail settings.", 500);
    }
    return reply("Code sent to your college email.");
  }

  if (!old || old.email !== email || Date.now() - Date.parse(old.sent_at) > 600_000) return reply("This code has expired. Send a new one.", 400);
  if (old.attempts >= 5) return reply("Too many attempts. Send a new code.", 429);
  // Count the attempt first; matching on the old count stops parallel guesses.
  const { data: counted } = await db.from("college_otps").update({ attempts: old.attempts + 1 }).eq("user_id", user.id).eq("attempts", old.attempts).select();
  if (!counted?.length || hash(String(body.code ?? "").trim()) !== old.code_hash) return reply("Incorrect code.", 400);
  const { error } = await db.from("profiles").update({ college_email_verified: email }).eq("id", user.id);
  if (error) return reply("Could not save the verification.", 500);
  await db.from("college_otps").delete().eq("user_id", user.id);
  return reply("College email verified.");
}
