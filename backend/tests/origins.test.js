import assert from "node:assert/strict";
import test from "node:test";

import { isOriginAllowed, isPrivateLanOrigin, parseOrigin } from "../config/origins.js";

test("parseOrigin normalises valid URLs and rejects garbage", () => {
  assert.equal(parseOrigin("http://localhost:5173/"), "http://localhost:5173");
  assert.equal(parseOrigin("https://192.168.1.10:5000"), "https://192.168.1.10:5000");
  assert.equal(parseOrigin("not a url"), null);
  assert.equal(parseOrigin(""), null);
});

test("private LAN detection covers loopback and RFC1918 ranges", () => {
  assert.equal(isPrivateLanOrigin("http://localhost:5173"), true);
  assert.equal(isPrivateLanOrigin("http://127.0.0.1:5000"), true);
  assert.equal(isPrivateLanOrigin("http://192.168.100.13:5000"), true);
  assert.equal(isPrivateLanOrigin("http://10.0.0.5:3000"), true);
  assert.equal(isPrivateLanOrigin("http://172.20.1.2:8080"), true);
  assert.equal(isPrivateLanOrigin("https://evil.example.com"), false);
});

test("LAN origins can be disabled, explicit origins still work", () => {
  process.env.CLIENT_URL = "http://localhost:5173";
  process.env.ALLOWED_ORIGINS = "https://app.example.com";
  process.env.ALLOW_LAN_ORIGINS = "false";

  assert.equal(isOriginAllowed("http://localhost:5173"), true);
  assert.equal(isOriginAllowed("https://app.example.com"), true);
  assert.equal(isOriginAllowed("http://192.168.1.50:5000"), false);
  assert.equal(isOriginAllowed(undefined), true, "non-browser clients send no Origin");

  process.env.ALLOW_LAN_ORIGINS = "true";
  assert.equal(isOriginAllowed("http://192.168.1.50:5000"), true);
  assert.equal(isOriginAllowed("https://evil.example.com"), false);
});
