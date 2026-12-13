import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import express from "express";

import { noStoreApi, sanitizeRequest, securityHeaders } from "../middleware/securityMiddleware.js";
import { validatePassword } from "../utils/passwordPolicy.js";
import { sniffImageType } from "../middleware/uploadMiddleware.js";
import { isOriginAllowed } from "../config/origins.js";
import { validateEnv } from "../config/validateEnv.js";
import generateToken, { verifyToken } from "../utils/generateToken.js";

function runSanitizer({ body = {}, query = {}, params = {} } = {}) {
  const req = { body, query, params };
  let nextCalled = false;
  sanitizeRequest(req, {}, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  return req;
}

test("sanitizeRequest removes MongoDB operators and dotted keys", () => {
  const req = runSanitizer({
    body: { email: { $gt: "" }, password: "secret", nested: { ok: 1, "a.b": 2 } },
    query: { role: ["user", "admin"], "x.y": "z" },
    params: { id: "507f1f77bcf86cd799439011" },
  });

  assert.deepEqual(req.body.email, {});
  assert.equal(req.body.password, "secret");
  assert.equal(req.body.nested.ok, 1);
  assert.equal(req.body.nested["a.b"], undefined);
  assert.equal(req.query.role, "admin");
  assert.equal(req.query["x.y"], undefined);
  assert.equal(req.params.id, "507f1f77bcf86cd799439011");
});

test("sanitizeRequest blocks prototype pollution and control characters", () => {
  const body = JSON.parse('{"__proto__":{"polluted":true},"name":"a\\u0000b\\u0001c"}');
  const req = runSanitizer({ body });

  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(Object.hasOwn(req.body, "__proto__"), false);
  assert.equal(req.body.name, "abc");
});

test("sanitizeRequest leaves Stripe's raw webhook Buffer untouched", () => {
  const buffer = Buffer.from('{"id":"evt_1"}');
  const req = runSanitizer({ body: buffer });
  assert.equal(Buffer.isBuffer(req.body), true);
  assert.equal(req.body.toString(), '{"id":"evt_1"}');
});

test("password policy rejects weak, long and personal passwords", () => {
  assert.equal(validatePassword("short").ok, false);
  assert.equal(validatePassword("password123").ok, false);
  assert.equal(validatePassword("12345678").ok, false);
  assert.equal(validatePassword("x".repeat(73)).ok, false);
  assert.equal(validatePassword("atifs-secret-99", { email: "atifs@example.com" }).ok, false);
  assert.equal(validatePassword("ali-secret-99", { name: "Ali" }).ok, false);
  assert.equal(validatePassword("Correct-Horse-Battery-9").ok, true);
});

test("image sniffing accepts real signatures and rejects disguised files", () => {
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16)]);
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(8),
  ]);
  const gif = Buffer.concat([Buffer.from("GIF89a", "ascii"), Buffer.alloc(10)]);
  const webp = Buffer.concat([Buffer.from("RIFF", "ascii"), Buffer.alloc(4), Buffer.from("WEBP", "ascii"), Buffer.alloc(4)]);
  const svg = Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>");

  assert.equal(sniffImageType(jpeg), "image/jpeg");
  assert.equal(sniffImageType(png), "image/png");
  assert.equal(sniffImageType(gif), "image/gif");
  assert.equal(sniffImageType(webp), "image/webp");
  assert.equal(sniffImageType(svg), null);
  assert.equal(sniffImageType(Buffer.from("not an image at all")), null);
});

test("private LAN origins are trusted in development but not production by default", () => {
  const previousEnv = process.env.NODE_ENV;
  const previousLan = process.env.ALLOW_LAN_ORIGINS;

  try {
    process.env.NODE_ENV = "development";
    delete process.env.ALLOW_LAN_ORIGINS;
    assert.equal(isOriginAllowed("http://192.168.1.50:5173"), true);

    process.env.NODE_ENV = "production";
    delete process.env.ALLOW_LAN_ORIGINS;
    assert.equal(isOriginAllowed("http://192.168.1.50:5173"), false);

    process.env.ALLOW_LAN_ORIGINS = "true";
    assert.equal(isOriginAllowed("http://192.168.1.50:5173"), true);
  } finally {
    if (previousEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv;
    if (previousLan === undefined) delete process.env.ALLOW_LAN_ORIGINS;
    else process.env.ALLOW_LAN_ORIGINS = previousLan;
  }
});

test("JWTs are signed with a token version and verified with fixed claims", () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "unit-test-secret-that-is-long-enough-123";

  try {
    const token = generateToken({ _id: "507f1f77bcf86cd799439011", tokenVersion: 3 });
    const decoded = verifyToken(token);
    assert.equal(decoded.tv, 3);
    assert.equal(decoded.iss, "driveeasy-api");
    assert.equal(decoded.aud, "driveeasy-app");

    assert.throws(() => verifyToken(`${token}tampered`));
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

test("startup validation rejects placeholder JWT secrets", () => {
  const previous = {
    JWT_SECRET: process.env.JWT_SECRET,
    MONGODB_URI: process.env.MONGODB_URI,
  };
  try {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/security_test";
    process.env.JWT_SECRET = "replace_with_a_long_random_secret";
    const weak = validateEnv({ exit: false });
    assert.ok(weak.errors.some((error) => error.includes("JWT_SECRET")));

    process.env.JWT_SECRET = "x".repeat(48);
    const result = validateEnv({ exit: false });
    assert.equal(result.errors.length, 0);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("security middleware applies headers, no-store and sanitisation over HTTP", async () => {
  const app = express();
  app.use(securityHeaders);
  app.use(express.json());
  app.use(sanitizeRequest);
  app.use(noStoreApi);
  app.post("/api/echo", (req, res) => res.json({ body: req.body, query: req.query }));

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/echo?role=user&role=admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: { $gt: "" }, name: "ok" }),
    });
    const data = await response.json();

    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.match(response.headers.get("content-security-policy") || "", /default-src 'self'/);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(data.body.email, {});
    assert.equal(data.body.name, "ok");
    assert.equal(data.query.role, "admin");
  } finally {
    server.close();
  }
});
