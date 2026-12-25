import { spaceQueryClient } from "@hatch/space-sdk/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./theme.css";

const rootEl = document.querySelector<HTMLElement>("[data-generated-space-root]");
if (!rootEl) {
  throw new Error("missing generated space root element");
}

// 遊戲本體出錯時留下說明與重新載入按鈕，不會只剩空白頁
class AppErrorBoundary extends Component<{ children: ReactNode }, { message: string }> {
  override state = { message: "" };
  static getDerivedStateFromError(error: unknown) { return { message: String((error as Error)?.message || error || "未知錯誤").slice(0, 160) }; }
  override render() {
    if (!this.state.message) return this.props.children;
    return (
      <div role="alert" className="fixed inset-0 flex items-center justify-center bg-[#100f12] px-6 text-center text-[#f4e3bf]">
        <div className="w-full max-w-sm">
          <h1 className="text-xl font-black">遊戲畫面發生錯誤</h1>
          <p className="mt-2 text-sm leading-relaxed">最近一次存檔沒有受影響。請重新載入繼續玩；如果有開網頁翻譯，請先關掉。</p>
          <p className="mt-3 break-words text-xs opacity-70">錯誤訊息：{this.state.message}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-5 w-full rounded-2xl bg-[#d9b26a] py-3 font-black text-[#100f12]">重新載入</button>
        </div>
      </div>
    );
  }
}

// If you edit this file: keep `<QueryClientProvider client={spaceQueryClient}>`
// wrapping the app (every space shares the SDK's QueryClient), and keep
// BOTH the `hatch-space-root` class AND the `data-hatch-space-root`
// attribute on the outer div. The SDK styles select on
// `.hatch-space-root[data-hatch-space-root]` to apply mobile safe-area
// insets (notches, gesture bars, etc.), correct viewport sizing, and the
// hosting header/chrome offsets — dropping either breaks layout silently.
createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={spaceQueryClient}>
      <div className="hatch-space-root notranslate" data-hatch-space-root translate="no">
        <AppErrorBoundary><App /></AppErrorBoundary>
      </div>
    </QueryClientProvider>
  </StrictMode>,
);
