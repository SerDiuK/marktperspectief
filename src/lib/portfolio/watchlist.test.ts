import { expect, it } from "vitest";
import { priceDaily, valuations } from "@/db/schema";
import { freshDb, insertRawImport } from "@/db/test-db";
import { loadWatchlist } from "./watchlist";

it("lists names not held by their current valuation's highest live buy price, closest first", async () => {
    const db = await freshDb();
    const rawImportId = await insertRawImport(db);
    const cases = {
        pessimistic: { value: 80, inputs: {} },
        realistic: { value: 100, inputs: {} },
        optimistic: { value: 120, inputs: {} },
    };
    const valuation = (externalKey: string, instrumentId: string, actions: typeof valuations.$inferInsert.actions) =>
        ({
            externalKey,
            rawImportId,
            instrumentId,
            date: "2026-12-01",
            method: "other",
            discountRate: 0.09,
            cases,
            actions,
        }) as const;

    await db.insert(valuations).values([
        valuation("1", "lvmh", [{ side: "buy", price: 500 }]),
        valuation("2", "lvmh", [
            { side: "buy", price: 300 },
            { side: "buy", price: 350 },
        ]),
        valuation("3", "nestle", [{ side: "buy", price: 70 }]),
        valuation("4", "philips", [{ side: "buy", price: 30, until: "2026-12-07" }]),
        valuation("5", "kbc", [{ side: "sell", price: 90 }]),
        valuation("6", "heineken", [{ side: "buy", price: 60 }]),
    ]);
    await db.insert(priceDaily).values([
        { instrumentId: "lvmh", date: "2026-12-04", close: 400 },
        { instrumentId: "lvmh", date: "2026-12-07", close: 385 },
        { instrumentId: "nestle", date: "2026-12-07", close: 70 },
    ]);

    const watched = await loadWatchlist(db, new Set(["heineken"]), "2026-12-08");

    expect(watched.map(({ instrumentId, buyPrice, price }) => ({ instrumentId, buyPrice, price }))).toEqual([
        { instrumentId: "nestle", buyPrice: 70, price: 70 },
        { instrumentId: "lvmh", buyPrice: 350, price: 385 },
    ]);
});
