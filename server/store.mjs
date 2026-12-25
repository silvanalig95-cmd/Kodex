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

  /** Keeps a copy of a world as it is saved now, beside it: `world.<name>.json`. An earlier copy of that name stays. */
  async function backup(world, name) {
    if (!ID.test(world.id) || !/^[a-z0-9-]{1,40}$/.test(name)) throw new Error("bad backup name");
    const copy = path.join(dir, world.id, `world.${name}.json`);
    try {
      await writeFile(copy, await readFile(fileOf(world.id)), { flag: "wx" });
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
    return copy;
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

  // The desk: what the interface wants to keep with a world (map coordinates, open
  // windows). Its own file, so saving it never competes with the world itself.
  const deskOf = (id) => path.join(dir, id, "desk.json");

  async function loadDesk(id) {
    if (!ID.test(id)) return {};
    try {
      const desk = JSON.parse(await readFile(deskOf(id), "utf8"));
      return desk && typeof desk === "object" && !Array.isArray(desk) ? desk : {};
    } catch {
      return {};
    }
  }

  async function saveDesk(id, desk) {
    if (!ID.test(id)) throw new Error("bad world id");
    await writeFile(deskOf(id), JSON.stringify(desk));
  }

  // The book of what was missing: ways of showing a mechanic that the page did not have when one
  // came up ("show", "look"), and what the narrator reached for that the frame did not have or
  // would not take ("op": an unknown consequence, "ask": a question to the table it could not put,
  // "refused": a known consequence it turned down, "unread": a line it could not read).
  const wishFile = path.join(dir, "wishes.json");

  async function wishes() {
    try {
      const all = JSON.parse(await readFile(wishFile, "utf8"));
      return Array.isArray(all) ? all : [];
    } catch {
      return [];
    }
  }

  let writing = Promise.resolve(); // one at a time: several may come from a single turn
  function wish({ kind, name, world, rule, text }) {
    const next = writing.then(async () => {
      const all = await wishes();
      const now = new Date().toISOString();
      const sample = typeof text === "string" ? text.slice(0, 300) : undefined;
      const found = all.find((w) => w.kind === kind && w.name === name);
      if (found) Object.assign(found, { count: found.count + 1, last: now, ...(sample ? { text: sample, world } : {}) });
      else all.push({ kind, name, world, rule, ...(sample ? { text: sample } : {}), count: 1, first: now, last: now });
      await mkdir(dir, { recursive: true });
      await writeFile(wishFile, JSON.stringify(all.slice(-300), null, 1));
    });
    writing = next.catch(() => {});
    return next;
  }

  return { dir, load, save, backup, list, trash, loadDesk, saveDesk, wishes, wish };
}
