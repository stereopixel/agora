import path from "node:path";
import z from "zod";
import { config } from "dotenv";

// One .env at the repo root, shared with compose. In containers the values come from compose;
// dotenv never overrides variables that are already set.
const envFile = process.env.NODE_ENV === "test" ? ".env.test" : ".env";
config({ path: path.join(import.meta.dir, "../..", envFile), quiet: true });

const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const;
const bool = z.enum(["true", "false"]).transform((v) => v === "true");
const hex32 = z.string().regex(/^[0-9a-f]{64}$/, "64 lowercase hex characters");

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4300),

    LOG_LEVEL: z.enum(LOG_LEVELS).default("info"),
    LOG_PRETTY: bool.default(false),

    DATABASE_URL: z.url(),
    DB_POOL_MAX: z.coerce.number().int().positive().default(10),

    /** The site's origin as players open it (auth cookies, passkeys and checkout return here). */
    PUBLIC_URL: z.url().default("http://localhost:5180"),
    /** How many proxies append to X-Forwarded-For in front of us (nginx alone: 1). */
    PROXY_HOPS: z.coerce.number().int().min(0).default(1),

    BETTER_AUTH_SECRET: z.string().min(32, "at least 32 characters"),
    /** `log` writes sign-in codes to the log instead of emailing them (development only). */
    EMAIL_MODE: z.enum(["log", "smtp"]).default("log"),
    SMTP_HOST: z.string().default(""),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().default(""),
    SMTP_PASS: z.string().default(""),
    SMTP_FROM: z.string().default("Agora <no-reply@localhost>"),

    /**
     * Sales are open: sign-in, accounts, the store and entitlement tokens are served. Off (the
     * default), those routes don't exist, and email and Polar settings aren't needed.
     */
    // `demo` runs the shop in each browser with free coins and no API part, so the server sells
    // nothing: a full stack started with STORE=demo must still boot rather than crash-loop.
    STORE: z.enum(["true", "false", "demo"]).transform((v) => v === "true").default(false),

    /** Polar (merchant of record). Empty: the store is closed (catalog empty, checkout 503). */
    POLAR_ACCESS_TOKEN: z.string().default(""),
    POLAR_WEBHOOK_SECRET: z.string().default(""),
    POLAR_SERVER: z.enum(["sandbox", "production"]).default("sandbox"),

    /**
     * Ed25519 seed (hex) that signs entitlement tokens, and its key id. The public keys peers
     * trust are `ENTITLEMENT_KEYS` (JSON `[{"kid","pk"}]`, published in /config.js); keep a
     * retired key there for a token lifetime after rotating. Empty: no tokens are issued.
     */
    ENTITLEMENT_KEY: hex32.or(z.literal("")).default(""),
    ENTITLEMENT_KID: z.string().min(1).max(32).default("k1"),
    ENTITLEMENT_KEYS: z.string().default("[]"),

    /** coturn's `static-auth-secret`. Empty: /api/turn hands out no relay. */
    TURN_SECRET: z.string().default(""),
    /** Comma-separated TURN URLs, e.g. `turn:turn.example.com:3478?transport=udp`. */
    TURN_URLS: z.string().default(""),
    TURN_TTL: z.coerce.number().int().min(300).max(86_400).default(3600),
  })
  .superRefine((e, ctx) => {
    if (e.NODE_ENV !== "production") return;
    const need = (key: keyof typeof e, ok: boolean, message: string) =>
      ok || ctx.addIssue({ code: "custom", path: [key], message });
    need("ENTITLEMENT_KEY", e.ENTITLEMENT_KEY !== "", "required in production");
    need("TURN_SECRET", e.TURN_SECRET.length >= 32, "at least 32 characters in production");
    need("PUBLIC_URL", e.PUBLIC_URL.startsWith("https://"), "must be https in production");
    // compose fills in `agora` when POSTGRES_PASSWORD is unset.
    const dbPassword = decodeURIComponent(new URL(e.DATABASE_URL).password);
    need("DATABASE_URL", dbPassword.length >= 16, "needs a database password of at least 16 characters (POSTGRES_PASSWORD)");
    if (!e.STORE) return;
    // Selling: codes must reach people, and Polar must be the real one.
    const selling = "required in production with STORE=true";
    need("EMAIL_MODE", e.EMAIL_MODE === "smtp", "must be smtp in production with STORE=true");
    need("SMTP_HOST", e.SMTP_HOST !== "", selling);
    need("POLAR_ACCESS_TOKEN", e.POLAR_ACCESS_TOKEN !== "", selling);
    need("POLAR_WEBHOOK_SECRET", e.POLAR_WEBHOOK_SECRET !== "", selling);
    need("POLAR_SERVER", e.POLAR_SERVER === "production", "must be production in production with STORE=true");
  });

export type Env = z.infer<typeof EnvSchema>;

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment:\n" + z.prettifyError(parsed.error));
  process.exit(1);
}

const env: Env = parsed.data;
export default env;
