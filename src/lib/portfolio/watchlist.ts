import { and, eq, inArray, max, or } from "drizzle-orm";
import type { Db } from "@/db/connect";
import { instruments, priceDaily } from "@/db/schema";
import { loadValuations } from "./holding";
import { loadTheses } from "./load";

export type Watched = Awaited<ReturnType<typeof loadWatchlist>>[number];

/**
 * Every instrument not held whose current valuation has a buy price that hasn't
 * lapsed, closest to it first. The buy price is the highest, the first one the
 * close reaches on the way down; prices are in the listing's currency.
 */
export async function loadWatchlist(db: Db, held: Set<string>, today: string) {
    const [valuations, theses] = await Promise.all([loadValuations(db), loadTheses(db)]);
    const buys = [...valuations].flatMap(([instrumentId, { actions }]) => {
        const prices = actions
            .filter(({ side, until }) => side === "buy" && (!until || until >= today))
            .map(({ price }) => price);

        return held.has(instrumentId) || !prices.length ? [] : [{ instrumentId, buyPrice: Math.max(...prices) }];
    });

    if (!buys.length) return [];

    const ids = buys.map(({ instrumentId }) => instrumentId);
    const [names, latest] = await Promise.all([
        db
            .select({ id: instruments.id, name: instruments.name, currency: instruments.currency })
            .from(instruments)
            .where(inArray(instruments.id, ids)),
        db
            .select({ instrumentId: priceDaily.instrumentId, date: max(priceDaily.date) })
            .from(priceDaily)
            .where(inArray(priceDaily.instrumentId, ids))
            .groupBy(priceDaily.instrumentId),
    ]);
    const closes = latest.length
        ? await db
              .select({ instrumentId: priceDaily.instrumentId, date: priceDaily.date, close: priceDaily.close })
              .from(priceDaily)
              .where(
                  or(
                      ...latest.map(({ instrumentId, date }) =>
                          and(eq(priceDaily.instrumentId, instrumentId), eq(priceDaily.date, date ?? "")),
                      ),
                  ),
              )
        : [];
    const instrument = new Map(names.map((row) => [row.id, row]));
    const close = new Map(closes.map((row) => [row.instrumentId, row]));

    return buys
        .map(({ instrumentId, buyPrice }) => {
            const last = close.get(instrumentId);

            return {
                instrumentId,
                name: instrument.get(instrumentId)?.name ?? instrumentId,
                currency: instrument.get(instrumentId)?.currency ?? "EUR",
                type: theses.get(instrumentId)?.type ?? null,
                price: last?.close ?? null,
                priceDate: last?.date ?? null,
                buyPrice,
                distance: last ? last.close / buyPrice - 1 : null,
            };
        })
        .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
}
