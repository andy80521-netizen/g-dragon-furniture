// 測試專用伺服器：在 Muse 之外開啟遊戲。資料庫放記憶體，永遠不碰真實存檔。
//   bun tools/dev/setup.ts && bun tools/dev/server.ts
import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import tailwind from "bun-plugin-tailwind";
import { Actions } from "../../server/src/actions";
import type { ActionsModule, Ctx, Viewer } from "@hatch/space-sdk";

const root = join(import.meta.dir, "../..");
const sqlite = new Database(":memory:");
for (const f of readdirSync(join(root, "drizzle")).filter((n) => n.endsWith(".sql")).sort())
  sqlite.exec(readFileSync(join(root, "drizzle", f), "utf8"));
const db = drizzle(sqlite);
const viewer: Viewer = process.env.PLAYER === "hu"
  ? { source: "peer", museId: "muse1vgund3k9ye03hfe6xnpuxud4cua40j5k7n3hdpamfupxfnjkgsms6gpahd" }
  : { isOwner: true };
const ctx = { viewer, db: () => db, invalidateQueries: () => {} } as unknown as Ctx;

const outdir = process.env.OUT ?? "/tmp/gd-dev-build";
const built = await Bun.build({ entrypoints: [join(root, "client/index.html")], outdir, target: "browser",
  define: { "process.env.NODE_ENV": '"production"' }, plugins: [tailwind] });
if (!built.success) { console.error(built.logs); process.exit(1); }

const server = Bun.serve({ port: Number(process.env.PORT ?? 4173), hostname: "127.0.0.1", async fetch(req) {
  const path = new URL(req.url).pathname;
  if (path === "/actions") {
    try {
      const { action, args } = await req.json() as { action: string; args: unknown };
      const def = (Actions as unknown as ActionsModule)[action];
      if (!def) throw new Error(`unknown action ${action}`);
      return Response.json({ ok: true, data: def.response.parse(await def.handler(ctx, def.request.parse(args))) });
    } catch (e) { return Response.json({ ok: false, error: e instanceof Error ? e.message : String(e) }); }
  }
  const file = Bun.file(join(outdir, path === "/" ? "index.html" : path));
  return await file.exists() ? new Response(file) : new Response("not found", { status: 404 });
} });
console.log(`http://127.0.0.1:${server.port}`);
