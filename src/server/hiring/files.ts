// Resume storage under <STORAGE_DIR>/hiring/. Same root as src/server/storage.ts, without editing it.
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { readStored, storageRoot } from "@/server/storage";
import type { UploadExt } from "./intake";

export async function saveResume(bytes: Uint8Array, ext: UploadExt): Promise<string> {
  const dir = path.join(storageRoot(), "hiring");
  await mkdir(dir, { recursive: true });
  const key = `hiring/${randomUUID()}.${ext}`;
  await writeFile(path.join(storageRoot(), key), bytes);
  return key;
}

export async function removeResume(key: string): Promise<void> {
  const safe = path.normalize(key);
  if (!safe.startsWith("hiring") || safe.includes("..")) return;
  await rm(path.join(storageRoot(), safe), { force: true });
}

export const readResume = readStored;
