import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const gameSave = sqliteTable("game_save", {
  id: integer("id").primaryKey(),
  stateJson: text("state_json").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Rolling backups of each player's save slot (game_save id 1 = Sunny,
// id 2 = Hu; they test separately and never share a save), so a reset or a
// bad overwrite can be undone from the start screen. The newest few per
// slot are kept (see actions.ts). Backups from before the split default to
// Sunny's slot, matching the original shared save.
export const saveBackups = sqliteTable("save_backups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slot: text("slot").notNull().default("sunny"),
  stateJson: text("state_json").notNull(),
  reason: text("reason").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
