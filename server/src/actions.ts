import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, desc, eq, inArray } from "drizzle-orm";
import * as schema from "./schema";

// Two independent save slots so Sunny and Hu can test separately without
// overwriting each other: game_save id 1 = Sunny (the original save, kept
// as-is), id 2 = Hu (starts empty). Backups are kept per slot too.
//
// A player once reported the save vanished mid-playtest: the start
// screen's 重新開始 button deleted it in one tap with no confirmation, there
// was no backup to undo it, and save failures were swallowed silently on the
// client. So now: every reset/restore first backs the current save up,
// periodic autosave backups are kept, and a save that would move progress
// backwards (fewer branches or an earlier day than the stored save — e.g. a
// stale second session, or a fresh default state racing the initial load)
// is refused instead of overwriting the real progress. All of that applies
// per slot: one player's reset, backup or regression guard never touches
// the other player's save.

const slotSchema = z.enum(["sunny", "hu"]);
type SaveSlot = z.infer<typeof slotSchema>;
const SLOT_ROW_ID: Record<SaveSlot, number> = { sunny: 1, hu: 2 };
const SLOT_LABEL: Record<SaveSlot, string> = { sunny: "Sunny", hu: "Hu" };

const summarySchema = z.object({
  day: z.number(),
  money: z.number(),
  level: z.number(),
  branchCount: z.number(),
  staffCount: z.number(),
});
type SaveSummary = z.infer<typeof summarySchema>;

const backupSchema = z.object({
  id: z.number(),
  updatedAt: z.string(),
  reason: z.string(),
  summary: summarySchema,
});

const slotSaveSchema = z.object({
  stateJson: z.string().nullable(),
  updatedAt: z.string().nullable(),
  summary: summarySchema.nullable(),
  backup: backupSchema.nullable(),
});

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function summarize(stateJson: string): SaveSummary {
  try {
    const parsed: unknown = JSON.parse(stateJson);
    const s = parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
    const branches = Array.isArray(s.branches)
      ? [...new Set(s.branches.filter((b): b is string => typeof b === "string" && b.length > 0 && b.length <= 64))]
      : [];
    const staff = Array.isArray(s.staff) ? s.staff : [];
    const branchCount = Math.min(50, branches.length || 1);
    return {
      day: Math.max(1, Math.min(100000, Math.trunc(finiteNumber(s.day, 1)))),
      money: Math.max(-1000000000, Math.min(1000000000000, finiteNumber(s.money, 0))),
      level: Math.max(1, Math.min(1000, Math.trunc(finiteNumber(s.level, 1)))),
      branchCount,
      // Branch staffing is unlimited (planner adjusts by local profit);
      // the client auto-fills opening staffing to 26 per branch + 10 independent
      // factory staff + 48 HQ staff (hybrid model: 8 departments x 6,
      // including the PR/news department,
      // fixed 9-18, customer service rotating 9-21) on load, so a
      // restored/seeded save with no staff rows yet still reports the
      // headcount the player will actually see. Old saves with the
      // 10-per-department HQ roster are trimmed to 6 per department by
      // the client on load; count the trimmed total here too.
      // Current saves (staffVersion 11+) are loaded exactly as saved.
      staffCount: Math.min(6000, staff.length && finiteNumber(s.staffVersion, 0) >= 11 ? staff.length : staff.length
        ? (() => {
            const hqCount = staff.filter(
              (m) => (m as Record<string, unknown> | null)?.branchId === "taipei-hq").length;
            return staff.length - hqCount + (hqCount > 0 ? Math.min(hqCount, 48) : 48);
          })()
        : branchCount * 26 + 58),
    };
  } catch {
    return { day: 1, money: 0, level: 1, branchCount: 1, staffCount: 84 };
  }
}

const MAX_BACKUPS = 10;
const AUTOSAVE_BACKUP_MS = 15 * 60 * 1000;

async function readMainSave(ctx: Ctx, slot: SaveSlot) {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.gameSave)
    .where(eq(schema.gameSave.id, SLOT_ROW_ID[slot]))
    .limit(1);
  return rows[0] ?? null;
}

const moreProgress = (a: SaveSummary, b: SaveSummary): boolean =>
  a.branchCount > b.branchCount || (a.branchCount === b.branchCount && a.day > b.day);

async function pushBackup(ctx: Ctx, slot: SaveSlot, stateJson: string, reason: string) {
  const db = ctx.db<typeof schema>();
  const latest = await db
    .select()
    .from(schema.saveBackups)
    .where(eq(schema.saveBackups.slot, slot))
    .orderBy(desc(schema.saveBackups.id))
    .limit(1);
  if (latest[0]?.stateJson === stateJson) return;
  await db.insert(schema.saveBackups).values({ slot, stateJson, reason, updatedAt: new Date() });
  const all = await db
    .select()
    .from(schema.saveBackups)
    .where(eq(schema.saveBackups.slot, slot))
    .orderBy(desc(schema.saveBackups.id));
  if (all.length <= MAX_BACKUPS) return;
  // Never age out the most-progressed backup or the latest manual reset:
  // those are the ones a player needs after losing a save. The remaining
  // places go to the newest backups.
  const keep = new Set<number>();
  const scored = all.map((row) => ({ id: row.id, summary: summarize(row.stateJson) }));
  const best = scored.reduce((a, b) => moreProgress(b.summary, a.summary) ? b : a);
  keep.add(best.id);
  const lastReset = all.find((row) => row.reason === "reset");
  if (lastReset) keep.add(lastReset.id);
  for (const row of all) {
    if (keep.size >= MAX_BACKUPS) break;
    keep.add(row.id);
  }
  const stale = all.filter((row) => !keep.has(row.id)).map((row) => row.id);
  if (stale.length) {
    await db.delete(schema.saveBackups).where(inArray(schema.saveBackups.id, stale));
  }
}

// Periodic rollback point (at most one per 15 min), so repeated saves or a
// stale tab retrying every minute cannot flush the older backups out.
async function pushPeriodicBackup(ctx: Ctx, slot: SaveSlot, stateJson: string, reason: string) {
  const db = ctx.db<typeof schema>();
  const latest = await db
    .select({ updatedAt: schema.saveBackups.updatedAt })
    .from(schema.saveBackups)
    .where(eq(schema.saveBackups.slot, slot))
    .orderBy(desc(schema.saveBackups.id))
    .limit(1);
  if (Date.now() - (latest[0]?.updatedAt.getTime() ?? 0) >= AUTOSAVE_BACKUP_MS) {
    await pushBackup(ctx, slot, stateJson, reason);
  }
}

// The backup worth offering for restore in this slot: the most-progressed
// one (most branches, then latest day), so an old reset backup is not
// hidden behind newer autosaves of a fresh game.
async function bestBackup(ctx: Ctx, slot: SaveSlot): Promise<z.infer<typeof backupSchema> | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.saveBackups)
    .where(eq(schema.saveBackups.slot, slot))
    .orderBy(desc(schema.saveBackups.id))
    .limit(MAX_BACKUPS);
  let best: z.infer<typeof backupSchema> | null = null;
  for (const row of rows) {
    const summary = summarize(row.stateJson);
    const candidate = {
      id: row.id,
      updatedAt: row.updatedAt.toISOString(),
      reason: row.reason,
      summary,
    };
    if (!best || moreProgress(summary, best.summary)) best = candidate;
  }
  return best;
}

// updatedAt doubles as the save's version (see baseUpdatedAt), so it must
// always move forward, even for two writes in the same millisecond.
async function writeMainSave(ctx: Ctx, slot: SaveSlot, stateJson: string) {
  const db = ctx.db<typeof schema>();
  const id = SLOT_ROW_ID[slot];
  const existing = await db.select({ updatedAt: schema.gameSave.updatedAt })
    .from(schema.gameSave).where(eq(schema.gameSave.id, id)).limit(1);
  const last = existing[0]?.updatedAt;
  const now = new Date(Math.max(Date.now(), (last?.getTime() ?? 0) + 1));
  if (last) {
    await db.update(schema.gameSave).set({ stateJson, updatedAt: now }).where(eq(schema.gameSave.id, id));
  } else {
    await db.insert(schema.gameSave).values({ id, stateJson, updatedAt: now });
  }
  return now;
}

async function readSlot(ctx: Ctx, slot: SaveSlot): Promise<z.infer<typeof slotSaveSchema>> {
  const row = await readMainSave(ctx, slot);
  const backup = await bestBackup(ctx, slot);
  if (!row) return { stateJson: null, updatedAt: null, summary: null, backup };
  return {
    stateJson: row.stateJson,
    updatedAt: row.updatedAt.toISOString(),
    summary: summarize(row.stateJson),
    backup,
  };
}

// Hu An An's Muse ID (shared-space collaborator with edit access). The
// start screen no longer asks "who are you": the viewer is recognised
// automatically — owner = Sunny, this ID = Hu — so clicking a save slot
// enters directly, while playing the other player's save still runs as
// temporary test-play (no autosave; manual save asks first). Unknown
// viewers (e.g. a public share link) may look around in temporary play,
// but the server refuses every durable write from them so a share-link
// guest can never overwrite, reset or restore Sunny's or Hu's save.
const HU_MUSE_ID = "muse1vgund3k9ye03hfe6xnpuxud4cua40j5k7n3hdpamfupxfnjkgsms6gpahd";

function viewerSlot(ctx: Ctx): SaveSlot | null {
  const viewer = ctx.viewer;
  if (viewer?.isOwner) return "sunny";
  if (
    (viewer?.source === "peer" && viewer.museId === HU_MUSE_ID) ||
    (viewer?.source === "local" && viewer.onBehalfOf?.museId === HU_MUSE_ID)
  ) return "hu";
  return null;
}

function requireKnownPlayer(ctx: Ctx): SaveSlot {
  const slot = viewerSlot(ctx);
  if (!slot) {
    throw new Error("訪客暫時遊玩不會寫入存檔；請用 Sunny 或 Hu 自己的 Muse 開啟遊戲再存檔。");
  }
  return slot;
}

function requireOwnSlot(ctx: Ctx, slot: SaveSlot): void {
  const mine = requireKnownPlayer(ctx);
  if (mine !== slot) {
    throw new Error(`只能重置或恢復自己的存檔，不能動 ${SLOT_LABEL[slot]} 的存檔。`);
  }
}

const MAX_STATE_JSON_CHARS = 4000000;

// Reject primitive/array/corrupt states before they can replace a real
// save. The client performs the full field-by-field sanitisation; the
// server independently enforces the core shape and hard size bounds.
function validateGameStateJson(stateJson: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stateJson);
  } catch {
    throw new Error("存檔資料不是有效的 JSON，已保留原存檔。");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("存檔資料格式不正確，已保留原存檔。");
  }
  const s = parsed as Record<string, unknown>;
  const branches = s.branches;
  if (
    !Array.isArray(branches) || branches.length < 1 || branches.length > 50 ||
    branches.some((b) => typeof b !== "string" || b.length < 1 || b.length > 64) ||
    new Set(branches).size !== branches.length
  ) {
    throw new Error("存檔的分店資料不正確，已保留原存檔。");
  }
  if (!Array.isArray(s.staff) || s.staff.length > 6000 ||
      s.staff.some((m) => !m || typeof m !== "object" || Array.isArray(m))) {
    throw new Error("存檔的員工資料不正確，已保留原存檔。");
  }
  const day = finiteNumber(s.day, Number.NaN);
  const money = finiteNumber(s.money, Number.NaN);
  const level = finiteNumber(s.level, Number.NaN);
  if (!Number.isFinite(day) || day < 1 || day > 100000 ||
      !Number.isFinite(money) || Math.abs(money) > 1000000000000 ||
      !Number.isFinite(level) || level < 1 || level > 1000) {
    throw new Error("存檔的天數、資金或等級不正確，已保留原存檔。");
  }
  for (const key of ["branchSettings", "branchPromos", "endorsements", "upgrades", "benefits", "stock", "ratings", "company", "branchGrowth", "branchGrowthMeta"] as const) {
    const value = s[key];
    if (value !== undefined && (!value || typeof value !== "object" || Array.isArray(value))) {
      throw new Error("存檔的經營資料不正確，已保留原存檔。");
    }
  }
  for (const key of ["requests", "deliveryOrders", "customDesigns", "mysteryReports", "cart", "bag"] as const) {
    const value = s[key];
    if (value !== undefined && (!Array.isArray(value) || value.length > 500)) {
      throw new Error("存檔的清單資料過大或不正確，已保留原存檔。");
    }
  }
}

export const Actions = {
  getSave: defineAction({
    description: "讀取 Sunny 與 Hu 兩份獨立遊戲存檔與各自可恢復的備份摘要，尚無存檔的格子回傳 null；同時回傳目前檢視者是誰（自動辨識，開始畫面不用選人名）。",
    request: z.object({}),
    response: z.object({
      sunny: slotSaveSchema,
      hu: slotSaveSchema,
      viewerSlot: slotSchema.nullable(),
    }),
    async handler(ctx) {
      const [sunny, hu] = await Promise.all([readSlot(ctx, "sunny"), readSlot(ctx, "hu")]);
      return { sunny, hu, viewerSlot: viewerSlot(ctx) };
    },
  }),
  saveGame: defineAction({
    description: "把進度存進指定的存檔格（Sunny 或 Hu，互不影響）；進度倒退，或載入後已被其他裝置更新過的存檔會被擋下並保留原存檔。",
    request: z.object({
      slot: slotSchema,
      stateJson: z.string().min(2).max(MAX_STATE_JSON_CHARS),
      // The updatedAt this session loaded or last saved (null = the slot was
      // empty). Omitted by clients from before this check existed.
      baseUpdatedAt: z.string().nullable().optional(),
      // The player saw both versions and chose to keep this one.
      overwrite: z.boolean().optional(),
    }),
    response: z.object({ ok: z.boolean(), updatedAt: z.string() }),
    async handler(ctx, args) {
      // Sunny/Hu may manually save the other player's slot after the UI
      // confirmation; unknown share-link viewers may never write.
      const mine = requireKnownPlayer(ctx);
      validateGameStateJson(args.stateJson);
      const current = await readMainSave(ctx, args.slot);
      const conflict = args.baseUpdatedAt !== undefined
        && (current?.updatedAt.toISOString() ?? null) !== args.baseUpdatedAt;
      if (conflict && !(args.overwrite && mine === args.slot)) {
        throw new Error(`存檔衝突：${SLOT_LABEL[args.slot]} 的存檔已在其他裝置或分頁更新過，這次沒有寫入，原存檔已保留。`);
      }
      if (conflict && current) await pushBackup(ctx, args.slot, current.stateJson, "conflict-overwrite");
      if (current) {
        const cur = summarize(current.stateJson);
        const next = summarize(args.stateJson);
        // Branches and day only ever move forward in this game. A save that
        // goes backwards is a stale session or an unloaded default state —
        // refuse it so it cannot wipe real progress.
        if (next.branchCount < cur.branchCount || next.day < cur.day) {
          await pushPeriodicBackup(ctx, args.slot, current.stateJson, "regression-guard");
          throw new Error(
            `存檔保護：${SLOT_LABEL[args.slot]} 這份進度（第 ${next.day} 天・${next.branchCount} 間分店）比已保存的存檔（第 ${cur.day} 天・${cur.branchCount} 間分店）舊，已保留原存檔，請重新整理後繼續經營。`,
          );
        }
        await pushPeriodicBackup(ctx, args.slot, current.stateJson, "autosave");
      }
      const now = await writeMainSave(ctx, args.slot, args.stateJson);
      ctx.invalidateQueries();
      return { ok: true, updatedAt: now.toISOString() };
    },
  }),
  resetGame: defineAction({
    description: "重新開始指定存檔格（Sunny 或 Hu）：先把該格目前存檔備份起來（可在開始畫面恢復），再刪除該格主存檔，另一格不受影響。",
    request: z.object({ slot: slotSchema }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireOwnSlot(ctx, args.slot);
      const db = ctx.db<typeof schema>();
      const existing = await readMainSave(ctx, args.slot);
      if (existing) await pushBackup(ctx, args.slot, existing.stateJson, "reset");
      await db.delete(schema.gameSave).where(eq(schema.gameSave.id, SLOT_ROW_ID[args.slot]));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
  restoreBackup: defineAction({
    description: "把指定存檔格的備份恢復為該格主存檔；該格目前的主存檔會先備份，另一格不受影響。",
    request: z.object({ slot: slotSchema, backupId: z.number().int().positive() }),
    response: z.object({ ok: z.boolean(), summary: summarySchema }),
    async handler(ctx, args) {
      requireOwnSlot(ctx, args.slot);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.saveBackups)
        .where(and(eq(schema.saveBackups.id, args.backupId), eq(schema.saveBackups.slot, args.slot)))
        .limit(1);
      const backup = rows[0];
      if (!backup) throw new Error("找不到這份備份存檔，可能已被較新的備份取代，或不屬於這個存檔格。");
      validateGameStateJson(backup.stateJson);
      const existing = await readMainSave(ctx, args.slot);
      if (existing && existing.stateJson !== backup.stateJson) {
        await pushBackup(ctx, args.slot, existing.stateJson, "before-restore");
      }
      await writeMainSave(ctx, args.slot, backup.stateJson);
      ctx.invalidateQueries();
      return { ok: true, summary: summarize(backup.stateJson) };
    },
  }),
  seedHuTestSave: defineAction({
    description:
      "把 Hu 的存檔設為全開世界 50 間分店的測試存檔（其它運營隨機分配，先備份 Hu 原存檔）；Sunny 的存檔完全不動，已種過 50 家版則不重複覆蓋。",
    request: z.object({}),
    response: z.object({
      seeded: z.boolean(),
      message: z.string(),
      summary: summarySchema.nullable(),
    }),
    async handler(ctx) {
      requireKnownPlayer(ctx); // only Sunny or Hu may seed Hu's test save
      const current = await readMainSave(ctx, "hu");
      if (current) {
        try {
          const parsed = JSON.parse(current.stateJson) as Record<string, unknown>;
          if (
            parsed.huTestSeeded === true && Array.isArray(parsed.branches) &&
            parsed.branches.length >= 50 && parsed.branches.includes("nagoya") &&
            parsed.branches.includes("brussels") && !parsed.branches.includes("hanoi")
          ) {
            return {
              seeded: false,
              message: "Hu 的全開分店測試存檔已存在，不重複覆蓋。",
              summary: summarize(current.stateJson),
            };
          }
        } catch { /* fall through and reseed with backup */ }
        await pushBackup(ctx, "hu", current.stateJson, "before-hu-test-seed");
      }
      // 全球 50 家：台灣3・東亞8・東南亞南亞5・中東2・歐洲14・北美8・拉美2・大洋洲5・補強3
      const branchIds = [
        "taipei", "taichung", "kaohsiung",
        "tokyo", "osaka", "seoul", "busan", "hongkong", "shanghai", "beijing", "nagoya",
        "singapore", "bangkok", "kualalumpur", "jakarta", "mumbai",
        "dubai", "doha",
        "paris", "london", "berlin", "munich", "rome", "milan", "barcelona", "madrid",
        "vienna", "copenhagen", "stockholm", "amsterdam", "zurich", "oslo",
        "newyork", "losangeles", "sanfrancisco", "seattle", "chicago", "toronto",
        "vancouver", "boston",
        "mexicocity", "saopaulo",
        "sydney", "melbourne", "brisbane", "perth", "auckland",
        "frankfurt", "brussels", "abudhabi",
      ];
      const rnd = (min: number, max: number) => Math.round(min + Math.random() * (max - min));
      const branchSettings: Record<string, { price: number; staff: number; promo: boolean; renovation: number }> = {};
      for (const id of branchIds) {
        branchSettings[id] = {
          price: rnd(0, 2),
          staff: rnd(20, 36),
          promo: Math.random() < 0.45,
          renovation: rnd(0, 5),
        };
      }
      const day = rnd(21, 60);
      const state = {
        huTestSeeded: true,
        staffVersion: 11,
        branchId: "taipei",
        branchSettings,
        money: rnd(2000000, 4200000),
        day,
        level: 20,
        xp: rnd(0, 900),
        satisfaction: rnd(66, 92),
        wallet: rnd(20000, 60000),
        branches: branchIds,
        staff: [],
        upgrades: {
          expand: rnd(1, 5), showroom: rnd(1, 5), variety: rnd(1, 5),
          ads: rnd(1, 5), training: rnd(0, 5),
        },
        benefits: {
          travel: rnd(0, 5), transfer: rnd(0, 5), training: rnd(0, 5),
          shares: rnd(0, 5), bonus: rnd(0, 5), promotion: rnd(0, 5),
        },
        company: {
          stage: Math.random() < 0.5 ? "listed" : "otc",
          sharePrice: rnd(18, 64),
          sharesOutstanding: 100000,
          employeeSharePool: rnd(2000, 10000),
          ipoDay: Math.max(1, day - rnd(7, 30)),
          priceHistory: [12, 16, 21, 19, 26, 31],
          totalRaised: rnd(200000, 900000),
        },
        totalCustomers: rnd(9000, 42000),
        totalSales: rnd(3000000, 14000000),
        tasksDone: rnd(40, 220),
        mediaScore: rnd(3, 5),
        deliveryStats: { completed: rnd(5, 80), codCollected: rnd(20000, 400000) },
        factoryQuality: { score: rnd(72, 97), defectRate: Math.round(Math.random() * 30) / 10, day },
        logisticsRuns: { road: rnd(2, 30), air: rnd(1, 20), container: rnd(1, 16) },
        nextBigEventDay: day + 14,
        bigEventCount: rnd(0, 4),
      };
      const stateJson = JSON.stringify(state);
      await writeMainSave(ctx, "hu", stateJson);
      ctx.invalidateQueries();
      return {
        seeded: true,
        message: "Hu 的存檔已全開世界 50 間分店做測試，其它運營隨機分配（原存檔已備份）；Sunny 的存檔未動。",
        summary: summarize(stateJson),
      };
    },
  }),
  restoreReportedProgress: defineAction({
    description:
      "依玩家回報恢復 Sunny 消失的存檔：台北、台中、高雄、東京、大阪、首爾、上海、香港共 8 間分店，資金 A$220,000；若 Sunny 已有實際進度則不覆蓋，Hu 的存檔不受影響。",
    request: z.object({}),
    response: z.object({
      restored: z.boolean(),
      message: z.string(),
      summary: summarySchema.nullable(),
    }),
    async handler(ctx) {
      requireOwnSlot(ctx, "sunny");
      const current = await readMainSave(ctx, "sunny");
      if (current) {
        const cur = summarize(current.stateJson);
        if (cur.branchCount > 1 || cur.day > 1) {
          return {
            restored: false,
            message: `已有進度存檔（第 ${cur.day} 天・${cur.branchCount} 間分店），不覆蓋。`,
            summary: cur,
          };
        }
        await pushBackup(ctx, "sunny", current.stateJson, "before-reported-restore");
      }
      // Only the facts the player reported (8 branches, about A$220,000) are
      // restored. Day count was not remembered, so it restarts at day 1;
      // level 6 is the minimum the Shanghai branch requires to open. Staff,
      // stock and the rest are filled in by the client's normal defaults on
      // load (26 staff per branch + 10 Taipei factory staff).
      const state = {
        staffVersion: 11,
        branchId: "taipei",
        money: 220000,
        day: 1,
        level: 6,
        xp: 0,
        satisfaction: 72,
        wallet: 20000,
        branches: [
          "taipei",
          "taichung",
          "kaohsiung",
          "tokyo",
          "osaka",
          "seoul",
          "hongkong",
          "shanghai",
        ],
        staff: [],
        nextBigEventDay: 15,
        bigEventCount: 0,
      };
      const stateJson = JSON.stringify(state);
      await writeMainSave(ctx, "sunny", stateJson);
      ctx.invalidateQueries();
      return {
        restored: true,
        message: "已依回報恢復 8 間分店與資金 A$220,000。",
        summary: summarize(stateJson),
      };
    },
  }),
} satisfies ActionsModule;
