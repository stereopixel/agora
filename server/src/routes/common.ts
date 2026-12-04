import { z } from "@hono/zod-openapi";
import { createMiddleware } from "hono/factory";
import type { SessionUser } from "../auth";
import type { Deps } from "../deps";

export const ErrorBody = z
  .object({ error: z.object({ code: z.string(), message: z.string() }) })
  .openapi("Error");

export const err = (code: string, message: string) => ({ error: { code, message } });

export const json = <T extends z.ZodType>(schema: T, description: string) => ({
  description,
  content: { "application/json": { schema } },
});

export const errors = {
  401: json(ErrorBody, "Not signed in"),
  503: json(ErrorBody, "Not configured on this server"),
};

export const Url = z.object({ url: z.url() }).openapi("Url");

/** Routes behind {@link signedIn} read the account with `c.get("user")`. */
export type SignedIn = { Variables: { user: SessionUser } };

/** Route middleware: 401 unless a session is signed in; the account goes in `user`. */
export const signedIn = (deps: Deps, message = "Not signed in") =>
  createMiddleware<SignedIn>(async (c, next) => {
    const user = await deps.auth.session(c.req.raw.headers);
    if (!user) return c.json(err("UNAUTHORIZED", message), 401);
    c.set("user", user);
    await next();
  });
