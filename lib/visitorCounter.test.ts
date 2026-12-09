import { describe, expect, it, vi } from "vitest";
import { fetchVisitorCount, incrementVisitorCount } from "@/lib/visitorCounter";

describe("visitorCounter", () => {
  it("increments atomically across simultaneous requests with zero lost updates", async () => {
    let persistedCount = 0;

    // Simulates single-threaded Durable Object serialization.
    let queue: Promise<void> = Promise.resolve();
    const fetchFn = vi.fn<typeof fetch>(async (input, init) => {
      expect(String(input)).toMatch(/^https:\/\/worker\.example\/(count|increment)$/);
      expect((init?.headers as Record<string, string>)?.Authorization).toBe("Bearer secret-token");

      if (init?.method === "POST") {
        let nextValue = 0;
        const step = queue.then(() => {
          persistedCount += 1;
          nextValue = persistedCount;
        });
        queue = step;
        await step;
        return Response.json({ total: nextValue });
      }

      await queue;
      return Response.json({ total: persistedCount });
    });

    const batch = await Promise.all(
      Array.from({ length: 25 }, () =>
        incrementVisitorCount({
          fetchFn,
          workerUrl: "https://worker.example",
          workerToken: "secret-token",
        }),
      ),
    );

    const totals = batch.map((res) => (res.available ? res.total : -1)).sort((a, b) => a - b);
    expect(totals).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));

    const latest = await fetchVisitorCount({
      fetchFn,
      workerUrl: "https://worker.example",
      workerToken: "secret-token",
    });
    expect(latest).toEqual({ total: 25, available: true });
  });

  it("degrades safely without throwing when unconfigured or unreachable", async () => {
    const unconfigured = await fetchVisitorCount({ workerUrl: "" });
    expect(unconfigured).toEqual({ total: null, available: false });

    const failingFetch = vi.fn<typeof fetch>(async () => {
      throw new Error("Network down");
    });
    const errored = await incrementVisitorCount({
      fetchFn: failingFetch,
      workerUrl: "https://worker.example",
    });
    expect(errored).toEqual({ total: null, available: false });
  });
});
