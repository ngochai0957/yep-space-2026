#!/usr/bin/env node
/* global console */
/**
 * Automated JSON Storage Backup Script (Phase 8 Deployment)
 * Usage: node scripts/backup.mjs [label]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const label = (process.argv[2] ?? 'scheduled').replace(/[^a-zA-Z0-9_-]/g, '_');
const root = process.env.STORAGE_ROOT
  ? path.resolve(process.env.STORAGE_ROOT)
  : path.resolve(process.cwd(), 'storage');
const dataDir = path.join(root, 'data');
const backupsDir = path.join(root, 'backups');

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const targetDir = path.join(backupsDir, `snapshot-${stamp}-${label}`);

await fs.mkdir(targetDir, { recursive: true });
const files = await fs.readdir(dataDir);
let count = 0;

for (const file of files) {
  if (!file.endsWith('.json')) continue;
  await fs.copyFile(path.join(dataDir, file), path.join(targetDir, file));
  count += 1;
}

console.log(`Backed up ${count} JSON files to ${targetDir}`);
