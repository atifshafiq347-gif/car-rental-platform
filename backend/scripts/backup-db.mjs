#!/usr/bin/env node
/**
 * MongoDB backup for the centralized DriveEasy host.
 *
 * Uses the application connection URI from backend/.env (never printed) and
 * exports every collection as newline-delimited JSON, which `mongoimport`
 * can restore directly. A mongodump-style binary archive is not required.
 *
 * Usage: npm run backup        (from backend/)
 *        BACKUP_DIR=D:\safe\backups npm run backup
 *
 * The backup contains personal data and password hashes: keep it private.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
dotenv.config({ path: path.join(__dirname, "../.env"), quiet: true });

if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is missing in backend/.env.");
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const backupRoot = process.env.BACKUP_DIR
  ? path.resolve(process.env.BACKUP_DIR)
  : path.join(ROOT, "backups");
const target = path.join(backupRoot, stamp);

const writeLine = (stream, line) =>
  stream.write(line) ? Promise.resolve() : new Promise((resolve) => stream.once("drain", resolve));

try {
  fs.mkdirSync(target, { recursive: true });
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  const summary = [];

  for (const { name, type } of collections.sort((a, b) => a.name.localeCompare(b.name))) {
    if (type && type !== "collection") continue;
    const file = path.join(target, `${name}.jsonl`);
    const stream = fs.createWriteStream(file, { encoding: "utf8" });
    let count = 0;
    const cursor = db.collection(name).find({});
    for await (const document of cursor) {
      await writeLine(stream, `${JSON.stringify(document)}\n`);
      count += 1;
    }
    await new Promise((resolve, reject) => {
      stream.end(resolve);
      stream.on("error", reject);
    });
    summary.push({ collection: name, documents: count });
    console.log(`  ${name}: ${count} document(s)`);
  }

  fs.writeFileSync(
    path.join(target, "backup-metadata.json"),
    JSON.stringify(
      {
        createdAt: new Date().toISOString(),
        database: mongoose.connection.name,
        collections: summary,
        restore:
          "mongoimport --uri <MONGODB_URI> --collection <name> --file <name>.jsonl",
      },
      null,
      2
    )
  );

  await mongoose.connection.close(false);
  console.log(`\nBackup complete: ${target}`);
  console.log("This folder contains personal data and password hashes. Store it privately.");
} catch (error) {
  console.error("Backup failed:", String(error.message).replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, "mongodb://[redacted]"));
  await mongoose.connection.close(false).catch(() => {});
  process.exit(1);
}
