/**
 * Diagnose the deployed app as a real signed-in user.
 * Creates a temporary confirmed auth user with a random password (directly in the DB),
 * signs in through Supabase Auth to get a real session, then prints a session cookie for the
 * browser test and deletes nothing yet. Run `live-session.mts cleanup <id>` to delete.
 *   npx tsx tests/integration/live-session.mts create
 *   npx tsx tests/integration/live-session.mts cleanup <userId>
 */
import { randomBytes, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });
const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
const [mode, arg] = process.argv.slice(2);

if (mode === "cleanup") {
  await sql`delete from auth.users where id = ${arg} and email like 'live-test-%@example.invalid'`;
  console.log("deleted test user", arg);
  await sql.end();
  process.exit(0);
}

const id = randomUUID();
const email = `live-test-${id.slice(0, 8)}@example.invalid`;
const password = randomBytes(18).toString("base64url");
await sql`
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated', ${email},
    extensions.crypt(${password}, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '')`;
await sql`
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
  values (${randomUUID()}, ${id}, ${id}, ${sql.json({ sub: id, email, email_verified: true })}, 'email', now(), now(), now())`;

const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
const session = await res.json();
if (!session.access_token) {
  console.error("sign-in failed:", session);
  await sql`delete from auth.users where id = ${id}`;
  process.exit(1);
}
// @supabase/ssr cookie format: "base64-" + base64url(JSON), chunked at 3180 chars.
const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split(".")[0];
const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
const chunks: { name: string; value: string }[] = [];
const name = `sb-${ref}-auth-token`;
if (value.length <= 3180) chunks.push({ name, value });
else for (let i = 0; i * 3180 < value.length; i++) chunks.push({ name: `${name}.${i}`, value: value.slice(i * 3180, (i + 1) * 3180) });
writeFileSync(process.argv[3] ?? "session-cookies.json", JSON.stringify({ userId: id, cookies: chunks }));
console.log("test user", id, "signed in; cookies:", chunks.map((c) => c.name).join(", "));
await sql.end();
