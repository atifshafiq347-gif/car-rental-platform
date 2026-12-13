/**
 * Generates a self-signed LAN certificate so phones can use GPS, camera and
 * push over HTTPS instead of plain HTTP.
 *
 * Usage (backend/): npm run cert:lan
 *
 * The certificate includes localhost, 127.0.0.1, ::1 and every current LAN
 * IPv4 address. Re-run it when the host IP changes. For a warning-free setup
 * on every device, mkcert is still the smoothest option (see LAN_SETUP.md).
 */
import selfsigned from "selfsigned";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const certDir = path.resolve(__dirname, "../certs");

const lanAddresses = Object.values(os.networkInterfaces())
  .flat()
  .filter((entry) => entry && entry.family === "IPv4" && !entry.internal)
  .map((entry) => entry.address);

const altNames = [
  { type: 2, value: "localhost" },
  { type: 2, value: os.hostname() },
  { type: 7, ip: "127.0.0.1" },
  { type: 7, ip: "::1" },
  ...lanAddresses.map((ip) => ({ type: 7, ip })),
];

const attrs = [{ name: "commonName", value: "DriveEasy LAN Development" }];
const pems = await selfsigned.generate(attrs, {
  days: 825,
  keySize: 2048,
  algorithm: "sha256",
  extensions: [
    { name: "basicConstraints", cA: true },
    { name: "keyUsage", keyCertSign: true, digitalSignature: true, keyEncipherment: true },
    { name: "extKeyUsage", serverAuth: true },
    { name: "subjectAltName", altNames },
  ],
});

fs.mkdirSync(certDir, { recursive: true });
fs.writeFileSync(path.join(certDir, "lan-key.pem"), pems.private, { mode: 0o600 });
fs.writeFileSync(path.join(certDir, "lan-cert.pem"), pems.cert);

console.log("LAN certificate generated:");
console.log(`  ${path.join(certDir, "lan-key.pem")}`);
console.log(`  ${path.join(certDir, "lan-cert.pem")}`);
console.log(`Included addresses: localhost, 127.0.0.1, ::1, ${lanAddresses.join(", ") || "no LAN IPv4 found"}`);
console.log("");
console.log("Next steps:");
console.log("  1. Add to backend/.env:");
console.log("       SSL_KEY=certs/lan-key.pem");
console.log("       SSL_CERT=certs/lan-cert.pem");
console.log("  2. Restart the backend and open https://<HOST_IP>:5000 on each device.");
console.log("  3. Because this is self-signed, each device must trust lan-cert.pem once");
console.log("     (or use mkcert for a fully trusted root - see LAN_SETUP.md).");
