import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { db } from "./db";
import env from "./env";
import { sendEmail } from "./lib/email";

import { CLIENT_IP_HEADER } from "./auth-header";

const site = new URL(env.PUBLIC_URL);

/**
 * Accounts exist only to buy things; playing never needs one. Sign-in is an emailed code (which
 * also creates the account) or a passkey added afterwards. No passwords.
 */
export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.PUBLIC_URL,
  basePath: "/api/auth",
  trustedOrigins: [site.origin],
  database: { db, type: "postgres" },
  advanced: {
    useSecureCookies: site.protocol === "https:",
    ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
  },
  rateLimit: {
    enabled: env.NODE_ENV === "production",
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/email-otp/send-verification-otp": { window: 600, max: 5 },
      "/sign-in/email-otp": { window: 600, max: 10 },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  emailAndPassword: { enabled: false },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 600,
      allowedAttempts: 5,
      async sendVerificationOTP({ email, otp, type }) {
        if (type !== "sign-in") return;
        await sendEmail({
          to: email,
          subject: `${otp} is your Agora sign-in code`,
          text: `Your sign-in code is ${otp}. It works for 10 minutes.\n\nIf you didn't ask for it, ignore this email.`,
        });
      },
    }),
    passkey({ rpID: site.hostname, rpName: "Agora", origin: site.origin }),
  ],
});

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export async function sessionUser(headers: Headers): Promise<SessionUser | null> {
  const s = await auth.api.getSession({ headers });
  return s ? { id: s.user.id, email: s.user.email, name: s.user.name } : null;
}
