"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type ToastKind = "info" | "success" | "error";

type Toast = {
  id: number;
  kind: ToastKind;
  message: string;
  href?: string;
  hrefLabel?: string;
};

type ToastCtx = {
  toast: (t: Omit<Toast, "id">) => void;
};

const Ctx = createContext<ToastCtx | null>(null);

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const toast = (t: Omit<Toast, "id">) => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 6500);
  };

  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,360px)] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-lg backdrop-blur ${
              t.kind === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-100"
                : t.kind === "error"
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-100"
                  : "border-white/15 bg-white/5 text-slate-100"
            }`}
          >
            <p>{t.message}</p>
            {t.href && (
              <a
                href={t.href}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block text-xs font-medium underline opacity-80 hover:opacity-100"
              >
                {t.hrefLabel ?? "View on Etherscan ↗"}
              </a>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
