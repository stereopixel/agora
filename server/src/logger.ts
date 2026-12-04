import pino from "pino";
import env from "./env";

const transport = env.LOG_PRETTY
  ? pino.transport({
      target: "pino-pretty",
      options: { colorize: true, translateTime: "SYS:standard", singleLine: true, ignore: "pid,hostname" },
    })
  : undefined;

export const logger = pino(
  {
    level: env.LOG_LEVEL,
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    redact: {
      paths: ["*.token", "*.secret", "*.password", "authorization", "headers.authorization"],
      censor: "[REDACTED]",
    },
  },
  transport,
);
