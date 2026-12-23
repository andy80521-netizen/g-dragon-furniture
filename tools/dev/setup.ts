// 安裝測試所需套件到 node_modules（已被 .gitignore 排除），不修改 package.json。
import { cpSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = join(import.meta.dir, "../..");
const pkg = await Bun.file(join(root, "package.json")).json();
delete pkg.dependencies["@hatch/space-sdk"];
pkg.devDependencies["bun-plugin-tailwind"] = "0.1.2";
const dir = mkdtempSync(join(tmpdir(), "gd-dev-"));
writeFileSync(join(dir, "package.json"), JSON.stringify(pkg));
const r = Bun.spawnSync(["bun", "install"], { cwd: dir, stdout: "inherit", stderr: "inherit" });
if (r.exitCode !== 0) process.exit(1);
rmSync(join(root, "node_modules"), { recursive: true, force: true });
try { renameSync(join(dir, "node_modules"), join(root, "node_modules")); }
catch { cpSync(join(dir, "node_modules"), join(root, "node_modules"), { recursive: true }); }
cpSync(join(import.meta.dir, "sdk"), join(root, "node_modules/@hatch/space-sdk"), { recursive: true });
