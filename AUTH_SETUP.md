# Login setup

1. Create a free project at supabase.com.
2. SQL Editor: paste all of `supabase/schema.sql` and run it.
3. Gmail sender: turn on 2-Step Verification on the Google account, then create an App Password.
4. Supabase > Authentication > Emails > SMTP Settings: enable custom SMTP.
   Host `smtp.gmail.com`, port `465`, username = your Gmail, password = the App Password,
   sender email = the same Gmail.
5. Authentication > Sign In / Providers > Email: keep Email enabled and **Confirm email ON**.
6. Authentication > Emails > Templates. The code only appears if the template has `{{ .Token }}`.
   - Confirm sign up: `<p>Your verification code is <b>{{ .Token }}</b></p>`
   - Reset password: `<p>Your password reset code is <b>{{ .Token }}</b></p>`
7. Copy `env.example` to `.env.local` and fill in the Project URL and anon/publishable key
   (Project Settings > API Keys). Never use the secret or service_role key.
8. Run `npm install`, then `npm run dev`.

Pages: `/signup`, `/login`, `/forgot-password`, `/account`.

On hosting (for example Vercel), add the same two variables and redeploy.

## Test checklist
- Sign up with a real email, enter the code, land on `/account`.
- Sign up again with the same email: rejected.
- `abc@` as email: rejected. Wrong code: rejected.
- Log out, reset the password, log in with the new one.
- Make yourself admin: the member list appears.
