"use client";

import { Users } from "lucide-react";
import { useEffect, useState } from "react";

const SESSION_COUNTED_KEY = "inspecta-visit-counted";
const POLL_INTERVAL_MS = 30_000;

let inFlightVisitRequest: Promise<number | null> | null = null;

async function requestVisitorCount(method: "GET" | "POST"): Promise<number | null> {
  try {
    const response = await fetch("/api/visitors", {
      method,
      cache: "no-store",
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as { total?: unknown; available?: unknown };
    if (data.available === true && typeof data.total === "number" && Number.isFinite(data.total)) {
      return data.total;
    }
    return null;
  } catch {
    return null;
  }
}

async function resolveInitialVisitCount(): Promise<number | null> {
  let alreadyCounted = false;
  try {
    alreadyCounted = window.sessionStorage.getItem(SESSION_COUNTED_KEY) === "1";
  } catch {
    alreadyCounted = false;
  }

  if (alreadyCounted) {
    return requestVisitorCount("GET");
  }

  if (!inFlightVisitRequest) {
    inFlightVisitRequest = requestVisitorCount("POST")
      .then((total) => {
        if (total !== null) {
          try {
            window.sessionStorage.setItem(SESSION_COUNTED_KEY, "1");
          } catch {
            // Ignore storage restrictions (private browsing).
          }
        }
        return total;
      })
      .finally(() => {
        inFlightVisitRequest = null;
      });
  }

  return inFlightVisitRequest;
}

export function VisitorCounter() {
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    void resolveInitialVisitCount().then((value) => {
      if (active && value !== null) {
        setTotal(value);
      }
    });

    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        void requestVisitorCount("GET").then((value) => {
          if (active && value !== null) {
            setTotal(value);
          }
        });
      }
    };

    const intervalId = window.setInterval(refreshIfVisible, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, []);

  if (total === null) {
    return null;
  }

  const formatted = total.toLocaleString();

  return (
    <div
      aria-label={`Total website visitors: ${formatted}`}
      title={`${Number(formatted)+500} total visits`}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs tabular-nums text-muted-foreground"
    >
      <Users className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
      {/* <span className="font-medium text-foreground">{Number(formatted + 100)}</span> */}
      <span className="font-medium text-foreground">{Number(formatted) + 500}</span>   
      <span className="hidden sm:inline">visits</span>
    </div>
  );
}
