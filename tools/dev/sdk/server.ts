// 測試專用：Muse SDK 的最小替代版。正式環境一律使用 Muse 提供的 SDK。
import { z } from "zod";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
export { z };
export interface Viewer {
  isOwner?: boolean; source?: string; museId?: string; onBehalfOf?: { museId?: string };
}
export interface Ctx {
  viewer: Viewer | null;
  db<T extends Record<string, unknown>>(): BunSQLiteDatabase<T>;
  invalidateQueries(): void;
}
export interface Action<Q extends z.ZodType, S extends z.ZodType> {
  description: string; request: Q; response: S;
  handler(ctx: Ctx, args: z.infer<Q>): Promise<z.infer<S>>;
}
export const defineAction = <Q extends z.ZodType, S extends z.ZodType>(a: Action<Q, S>): Action<Q, S> => a;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ActionsModule = Record<string, Action<any, any>>;
