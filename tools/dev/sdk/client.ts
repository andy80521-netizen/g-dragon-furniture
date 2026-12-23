// 測試專用替代版，見 server.ts。
import { QueryClient } from "@tanstack/react-query";
import type { Action } from "./server";
import type { z } from "zod";
export const spaceQueryClient = new QueryClient();
type Client<T> = { [K in keyof T]: T[K] extends Action<infer Q, infer S>
  ? (args: z.infer<Q>) => Promise<z.infer<S>> : never };
export function createActionClient<T>(): Client<T> {
  return new Proxy({}, { get: (_t, action) => async (args: unknown) => {
    const res = await fetch("./actions", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, args }) });
    const body = await res.json() as { ok: boolean; data?: unknown; error?: string };
    if (!body.ok) throw new Error(body.error);
    return body.data;
  } }) as Client<T>;
}
export type ApiRequest<A, K extends keyof A> = A[K] extends (args: infer Q) => unknown ? Q : never;
export type ApiResponse<A, K extends keyof A> = A[K] extends (args: never) => Promise<infer S> ? S : never;
