// Import first in every test file: env is parsed once per process.
process.env.DATABASE_URL ??= "postgres://agora:agora@localhost:5434/agora_test";
process.env.LOG_LEVEL ??= "silent";
process.env.BETTER_AUTH_SECRET ??= "test-secret-that-is-at-least-32-characters-long";
