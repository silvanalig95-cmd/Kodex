// Where worlds are kept: one folder per world under the saves folder, each holding a
// world.json. Plain files, so a save can be copied, backed up or synced like any other.

import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const ID = /^[a-z0-9][a-z0-9-]{2,59}$/;

export function createStore(dir) {
  const fileOf = (id) => path.join(dir, id, "world.json");

  async function load(id) {
    if (!ID.test(id)) return null;
    try {
      return JSON.parse(await readFile(fileOf(id), "utf8"));
    } catch {
      return null;
    }
  }

  /** Writes to a second file first and swaps it in, so a crash never leaves half a save. */
  async function save(world) {
    if (!ID.test(world.id)) throw new Error("bad world id");
    world.updatedAt = new Date().toISOString();
    await mkdir(path.dirname(fileOf(world.id)), { recursive: true });
    const tmp = fileOf(world.id) + ".tmp";
    await writeFile(tmp, JSON.stringify(world, null, 1));
    // A sync program or virus scanner may hold the old file for a moment; try again briefly.
    for (let attempt = 1; ; attempt++) {
      try {
        await rename(tmp, fileOf(world.id));
        break;
      } catch (err) {
        if (attempt >= 5 || !["EPERM", "EBUSY", "EACCES"].includes(err.code)) throw err;
        await new Promise((resolve) => setTimeout(resolve, 80 * attempt));
      }
    }
  }

  async function list() {
    const names = await readdir(dir, { withFileTypes: true }).catch(() => []);
    const worlds = await Promise.all(names.filter((n) => n.isDirectory() && ID.test(n.name)).map((n) => load(n.name)));
    return worlds.filter(Boolean).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  /** Moves a world into the trash folder inside the saves folder. Nothing is erased. */
  async function trash(id) {
    if (!ID.test(id) || !(await load(id))) return false;
    const bin = path.join(dir, ".papierkorb");
    await mkdir(bin, { recursive: true });
    await rename(path.join(dir, id), path.join(bin, `${id}-${Date.now()}`));
    return true;
  }

  return { dir, load, save, list, trash };
}
