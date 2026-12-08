import { asc, desc, eq } from "drizzle-orm";
import type { Db } from "@/db/connect";
import { dividendEvents, fxDaily, priceDaily } from "@/db/schema";
import { clearLedger, ingestRaw } from "@/lib/import/ingest";
import { syncMarketData } from "@/lib/market/sync";
import { refreshDerived } from "@/lib/portfolio/refresh";
import { type DemoMarket, demoExports } from "./exports";
import { draftId, instrumentsFile, json } from "./marker";
import { demoIsin, demoTheses, demoValuations, demoWatched } from "./plan";

const watchedFile = {
    name: "watched.json",
    bytes: json({
        chat: "instruments",
        draftId: draftId(2),
        instruments: [...demoWatched],
        aliases: [],
        corporateActions: [],
    }),
};

async function valuationFiles(db: Db, today: string) {
    const files = [];

    for (const [index, { id, cases, actions }] of demoValuations.entries()) {
        const [last] = await db
            .select({ close: priceDaily.close })
            .from(priceDaily)
            .where(eq(priceDaily.instrumentId, id))
            .orderBy(desc(priceDaily.date))
            .limit(1);

        if (!last) continue;

        const at = (multiple: number) => Math.round(last.close * multiple);
        const valuationCase = ({ multiple, pe }: { multiple: number; pe: number }) => ({
            value: at(multiple),
            inputs: { eps: Math.round((at(multiple) / pe) * 100) / 100, pe },
        });

        files.push({
            name: `valuation-${id}.json`,
            chat: true,
            bytes: json({
                chat: "valuation",
                draftId: draftId(200 + index),
                valuation: {
                    isin: demoIsin(id),
                    date: today,
                    method: "mid_cycle",
                    discountRate: 0.09,
                    cases: {
                        pessimistic: valuationCase(cases.pessimistic),
                        realistic: valuationCase(cases.realistic),
                        optimistic: valuationCase(cases.optimistic),
                    },
                    actions: actions.map(({ multiple, ...action }) => ({ ...action, price: at(multiple) })),
                },
            }),
        });
    }

    return files;
}

async function loadMarket(db: Db): Promise<DemoMarket> {
    const [closes, dividends, rates] = await Promise.all([
        db.select().from(priceDaily).orderBy(asc(priceDaily.date)),
        db.select().from(dividendEvents).orderBy(asc(dividendEvents.exDate)),
        db.select().from(fxDaily).orderBy(asc(fxDaily.date)),
    ]);

    return {
        closes: Map.groupBy(closes, ({ instrumentId }) => instrumentId),
        dividends: Map.groupBy(dividends, ({ instrumentId }) => instrumentId),
        usdPerEur: rates.flatMap(({ currency, date, perEur }) => (currency === "USD" ? [{ date, close: perEur }] : [])),
    };
}

export async function loadDemo(db: Db, today: string) {
    await clearLedger(db);

    const results = [await ingestRaw(db, instrumentsFile), await ingestRaw(db, watchedFile)];
    const sync = await syncMarketData(db);
    const exports = demoExports(await loadMarket(db), today);
    const encode = (text: string) => new TextEncoder().encode(`${text}\n`);
    const files = [
        instrumentsFile,
        watchedFile,
        { name: "Transactions.csv", bytes: encode(exports.transactions) },
        { name: "Account.csv", bytes: encode(exports.account) },
        ...demoTheses.map(({ id, ...thesis }, index) => ({
            name: `thesis-${id}.json`,
            bytes: json({
                chat: "thesis",
                draftId: draftId(100 + index),
                thesis: { isin: demoIsin(id), ...thesis },
            }),
        })),
        ...(await valuationFiles(db, today)),
    ];

    for (const file of files.slice(2)) results.push(await ingestRaw(db, file));

    await refreshDerived(db, today);

    return { sync, files, results };
}
