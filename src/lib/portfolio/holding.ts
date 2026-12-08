import { asc, desc, eq } from "drizzle-orm";
import type { Db } from "@/db/connect";
import { income, portfolioDaily, priceDaily, valuations } from "@/db/schema";
import { addDays } from "@/lib/dates";
import { fromMicro } from "@/lib/engine/money";
import { euroIncome, euroTrades, loadLedger, payments } from "./ledger";
import { loadHoldings, loadTheses } from "./load";

export type Holding = NonNullable<Awaited<ReturnType<typeof loadHolding>>>;

export async function loadValuations(db: Db) {
    const written = await db
        .select({
            instrumentId: valuations.instrumentId,
            date: valuations.date,
            method: valuations.method,
            discountRate: valuations.discountRate,
            cases: valuations.cases,
            actions: valuations.actions,
        })
        .from(valuations)
        .orderBy(asc(valuations.id));

    return new Map(written.map(({ instrumentId, ...valuation }) => [instrumentId, valuation]));
}

/**
 * Closes are in the listing's currency, from the first trade, or over the last
 * year for an instrument never traded, and entries come newest first.
 */
export async function loadHolding(db: Db, instrumentId: string) {
    const [ledger, [latest], lines, closes, current, theses] = await Promise.all([
        loadLedger(db),
        db.select({ date: portfolioDaily.date }).from(portfolioDaily).orderBy(desc(portfolioDaily.date)).limit(1),
        db.select().from(income).where(eq(income.instrumentId, instrumentId)),
        db
            .select({ date: priceDaily.date, close: priceDaily.close })
            .from(priceDaily)
            .where(eq(priceDaily.instrumentId, instrumentId))
            .orderBy(asc(priceDaily.date)),
        loadValuations(db),
        loadTheses(db),
    ]);
    const { trades, stockDividends, securities, events, toEur } = ledger;
    const security = securities.find(({ id }) => id === instrumentId);
    const own = trades.filter((trade) => trade.instrumentId === instrumentId);

    if (!security) return null;

    const { holdings, closed } = await loadHoldings(db, ledger, latest?.date);
    const payouts = payments(lines);
    const lastClose = closes.at(-1)?.date;
    const yearBefore = lastClose ? addDays(lastClose, -365) : "";
    const ownStockDividends = stockDividends.filter((dividend) => dividend.instrumentId === instrumentId);
    const euros = euroTrades(own, toEur);
    const dividends = euroIncome(payouts, {
        trades: own,
        stockDividends: ownStockDividends,
        events,
        currencies: new Map([[instrumentId, security.currency]]),
        toEur,
    });
    const entries = [
        ...own.map(({ tradeDate, side, broker, quantity, price }, i) => {
            const priced = side === "buy" || side === "sell";

            return {
                date: tradeDate,
                kind: side,
                broker,
                shares: quantity,
                price: priced ? price : null,
                eur: priced ? euros[i].cents / 100 : null,
            };
        }),
        ...ownStockDividends.map(({ date, broker, micro }) => ({
            date,
            kind: "stock_dividend" as const,
            broker,
            shares: fromMicro(micro),
            price: null,
            eur: null,
        })),
        ...payouts.map(({ payDate, broker }, i) => ({
            date: payDate,
            kind: "dividend" as const,
            broker,
            shares: null,
            price: null,
            eur: dividends[i].value / 100,
        })),
    ]
        .sort((a, b) => a.date.localeCompare(b.date))
        .reverse();

    return {
        instrumentId,
        name: security.name,
        symbol: security.yahooSymbol,
        currency: security.currency,
        closes: security.yahooSymbol ? closes.filter(({ date }) => date >= (own[0]?.tradeDate ?? yearBefore)) : [],
        entries,
        position: holdings.find((holding) => holding.instrumentId === instrumentId),
        periods: closed.filter((period) => period.instrumentId === instrumentId),
        valuation: current.get(instrumentId) ?? null,
        thesis: theses.get(instrumentId) ?? null,
    };
}
