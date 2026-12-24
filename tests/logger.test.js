import { expect, test } from "@jest/globals";

process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test";
process.env.DATABASE_URL ??= "postgresql://localhost/unused_test";
process.env.NODE_ENV = "test";
const { redactUrl } = await import("#lib/logger");

test("masque les secrets présents dans les URL", () => {
  expect(redactUrl("/api/reset-password/s3cret")).toBe("/api/reset-password/[REDACTED]");
  expect(redactUrl("/api/workspace/verify/s3cret?x=1")).toBe(
    "/api/workspace/verify/[REDACTED]?x=1",
  );
  expect(redactUrl("/cb?code=s3cret&state=s3cret")).toBe("/cb?code=[REDACTED]&state=[REDACTED]");
  expect(redactUrl("/api/workspace/1")).toBe("/api/workspace/1");
});
