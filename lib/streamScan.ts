import { ScanStreamEventSchema, type ScanRequest, type ScanStreamEvent } from "@/lib/scanContract";

export async function streamScanRequest(
  payload: ScanRequest,
  handlers: {
    signal?: AbortSignal;
    onEvent: (event: ScanStreamEvent) => void;
  },
): Promise<void> {
  const response = await fetch("/api/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: handlers.signal,
  });

  if (!response.ok) {
    let message = "Unable to run verification right now — please try again.";
    try {
      const json = (await response.json()) as { error?: unknown };
      if (typeof json.error === "string" && json.error.trim()) {
        message = json.error;
      }
    } catch {
      // Fall back to default friendly message.
    }
    throw new Error(message);
  }

  if (!response.body) {
    throw new Error("Verification stream could not be opened.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
          continue;
        }
        const parsed = ScanStreamEventSchema.safeParse(JSON.parse(trimmed));
        if (parsed.success) {
          handlers.onEvent(parsed.data);
        }
      }
    }

    const tail = buffer.trim();
    if (tail) {
      const parsed = ScanStreamEventSchema.safeParse(JSON.parse(tail));
      if (parsed.success) {
        handlers.onEvent(parsed.data);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
