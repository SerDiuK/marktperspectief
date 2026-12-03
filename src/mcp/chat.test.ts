import { eq } from "drizzle-orm";
import { afterEach, expect, it, vi } from "vitest";
import { getEffectiveTrades } from "@/db/ledger";
import { priceDaily, theses, transactions } from "@/db/schema";
import { freshDb } from "@/db/test-db";
import { instrumentsFile } from "@/lib/demo/marker";
import { ingestRaw } from "@/lib/import/ingest";
import { fetchEcbRates } from "@/lib/market/ecb";
import { fetchChart } from "@/lib/market/yahoo";
import { loadHolding } from "@/lib/portfolio/holding";
import { type ThesisInput, type TransactionInput, thesisInput } from "@/lib/schemas";
import {
    addInstrument,
    addTransaction,
    confirmDraft,
    confirmInstrument,
    confirmThesis,
    confirmTransaction,
    proposeThesis,
    readDraft,
    undoChatTransaction,
} from "./chat";

vi.mock("@/lib/import/raw-store", () => ({ putRaw: vi.fn() }));
vi.mock("@/lib/market/yahoo", () => ({ fetchChart: vi.fn() }));
vi.mock("@/lib/market/ecb", () => ({ fetchEcbRates: vi.fn() }));

afterEach(() => {
    vi.unstubAllEnvs();
});

const now = new Date("2026-10-29T23:30:00Z");
const buy = {
    instrument: "EXO",
    broker: "degiro",
    side: "buy",
    quantity: 10,
    price: 33.14,
    feesEur: 1,
} as const;
const wolters = { isin: "NL0000395903", name: "Wolters Kluwer", currency: "EUR", yahooSymbol: "WKL.AS" } as const;

async function setUp() {
    const database = await freshDb();

    await database.insert(priceDaily).values({
        instrumentId: "exor",
        date: "2026-10-29",
        close: 33.2,
    });

    return database;
}

async function draft(database: Awaited<ReturnType<typeof setUp>>, input: TransactionInput = buy) {
    const preview = await addTransaction(database, input, now);

    if (!("draftId" in preview)) throw new Error("No draft");

    return preview.draftId;
}

it("previews a trade on today's date in Madrid without recording it, warns on a price far from the close, and refuses a sell of more than is held or a date in the future", async () => {
    const database = await setUp();

    const preview = await addTransaction(database, buy, now);
    const typo = await addTransaction(database, { ...buy, price: 3.314 }, now);

    expect(preview).toMatchObject({
        instrument: "Exor",
        tradeDate: "2026-10-30",
        totalEur: 332.4,
        sharesAfter: 10,
        warnings: [],
    });
    expect(typo).toMatchObject({ warnings: [expect.stringContaining("15%")] });
    expect(await database.$count(transactions)).toBe(0);
    await expect(addTransaction(database, { ...buy, side: "sell" }, now)).rejects.toThrow("more shares than are held");
    await expect(addTransaction(database, { ...buy, tradeDate: "2026-10-31" }, now)).rejects.toThrow("in the future");
});

it("records a confirmed draft once and undoes it, and refuses a draft older than 30 minutes", async () => {
    const database = await setUp();
    const draftId = await draft(database);

    const first = await confirmTransaction(database, draftId, now);
    const again = await confirmTransaction(database, draftId, now);

    expect([first.status, again.status]).toEqual(["applied", "duplicate"]);
    expect(await getEffectiveTrades(database)).toHaveLength(1);

    await undoChatTransaction(database, draftId, now);
    expect(await getEffectiveTrades(database)).toHaveLength(0);

    const stale = await draft(database);
    const later = new Date(now.getTime() + 31 * 60_000);

    await expect(confirmTransaction(database, stale, later)).rejects.toThrow("No open draft");
});

it("confirms a draft from the dashboard by its kind after showing its preview, shows a saved trade as saved, and fetches a new instrument's prices", async () => {
    const database = await setUp();
    const trade = await draft(database);
    const instrument = await addInstrument(database, wolters, now);

    vi.mocked(fetchChart).mockResolvedValue({
        currency: "EUR",
        closes: [{ date: "2026-10-29", close: 60 }],
        dividends: [],
    });
    vi.mocked(fetchEcbRates).mockResolvedValue([]);

    expect(await readDraft(database, trade, now)).toMatchObject({
        instrument: "Exor",
        entry: { chat: "add" },
        preview: { sharesAfter: 10 },
    });
    await confirmDraft(database, trade, now);
    expect(await readDraft(database, trade, now)).toEqual({ saved: true });
    await confirmDraft(database, instrument.draftId, now);
    expect(await database.select().from(priceDaily).where(eq(priceDaily.instrumentId, "wolters-kluwer"))).toMatchObject(
        [{ close: 60 }],
    );
});

it("shows why a sell can no longer be saved once another sell has emptied the position, instead of failing the page", async () => {
    const database = await setUp();
    const sell = { ...buy, side: "sell" } as const;

    await confirmTransaction(database, await draft(database), now);

    const [first, second] = [await draft(database, sell), await draft(database, sell)];

    await confirmTransaction(database, first, now);

    expect(await readDraft(database, second, now)).toMatchObject({ error: expect.stringContaining("more shares") });
});

it("refuses to undo a chat trade the broker's export has replaced", async () => {
    const database = await setUp();
    const draftId = await draft(database);

    await confirmTransaction(database, draftId, now);
    await database.update(transactions).set({ supersededBy: "degiro:order-1" });

    await expect(undoChatTransaction(database, draftId, now)).rejects.toThrow("replaced");
});

it("saves a thesis only once confirmed, makes the newest one the holding's current thesis, and refuses a bargain with one pillar or a trade's draft", async () => {
    const database = await setUp();
    const bargain: ThesisInput = {
        instrument: "EXO",
        type: "bargain",
        pillars: [
            { claim: "US margins recover", wrongIf: "The US margin stays under 4% for two years" },
            { claim: "Buybacks go on", wrongIf: "They stop" },
        ],
        reason: "Cheap on normal earnings",
    };
    const propose = async (input: ThesisInput) => {
        const preview = await proposeThesis(database, input, now);

        if (!("draftId" in preview)) throw new Error("No draft");

        return preview.draftId;
    };

    await confirmTransaction(database, await draft(database), now);

    const first = await propose(bargain);

    expect(await database.$count(theses)).toBe(0);

    await confirmThesis(database, first, now);
    await confirmThesis(database, await propose({ ...bargain, type: "compounder", reason: "Its moat held" }), now);

    expect((await loadHolding(database, "exor"))?.position?.thesis).toMatchObject({ type: "compounder" });
    expect(thesisInput.safeParse({ ...bargain, pillars: bargain.pillars.slice(1) }).success).toBe(false);
    await expect(confirmThesis(database, await draft(database), now)).rejects.toThrow("not a thesis");
});

it("adds an instrument only once confirmed, so a trade can name it, and refuses an ISIN the ledger knows", async () => {
    const database = await setUp();
    const preview = await addInstrument(database, wolters, now);

    await expect(addTransaction(database, { ...buy, instrument: "WKL" }, now)).rejects.toThrow("No instrument matches");
    expect(await confirmInstrument(database, preview.draftId, now)).toMatchObject({ status: "applied" });
    expect(await addTransaction(database, { ...buy, instrument: "WKL" }, now)).toHaveProperty("draftId");
    await expect(
        addInstrument(database, { ...wolters, name: "Philips again", isin: "NL0000009538" }, now),
    ).rejects.toThrow("already belongs to philips");
});

it("adds no instrument on the public demo, where it would outlive the reload", async () => {
    const database = await setUp();

    vi.stubEnv("DEMO_MODE", "1");
    await ingestRaw(database, instrumentsFile);

    await expect(addInstrument(database, wolters, now)).rejects.toThrow("The demo takes no new instruments");
});
