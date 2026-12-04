import { SHARES_PER_CONTRACT } from "@/lib/engine/options";
import { chatEntry } from "@/lib/schemas";
import { emptyParse, type ParseResult } from "../types";

export function parseChat(text: string): ParseResult | null {
    let json: unknown;

    try {
        json = JSON.parse(text);
    } catch {
        return null;
    }

    const parsed = chatEntry.safeParse(json);

    if (!parsed.success) return null;

    const entry = parsed.data;
    const result = emptyParse();

    if (entry.chat === "void") return { ...result, voids: [entry.draftId] };

    if (entry.chat === "instruments") {
        const { instruments, aliases, corporateActions } = entry;

        return { ...result, instruments, aliases, corporateActions };
    }

    if (entry.chat === "put") {
        const { put, draftId: externalKey } = entry;
        const assignment = {
            source: "chat" as const,
            externalKey,
            broker: put.broker,
            isin: put.isin,
            side: "buy" as const,
            tradeDate: put.tradeDate,
            quantity: put.contracts * SHARES_PER_CONTRACT,
            price: put.strike,
            currency: "EUR" as const,
            feesEur: 0,
        };

        return {
            ...result,
            puts: [{ source: "chat", externalKey, optionCode: null, ...put }],
            trades: put.side === "assigned" ? [assignment] : [],
        };
    }

    if (entry.chat === "thesis") return { ...result, theses: [{ externalKey: entry.draftId, ...entry.thesis }] };

    if (entry.chat === "valuation") {
        return { ...result, valuations: [{ externalKey: entry.draftId, ...entry.valuation }] };
    }

    return {
        ...result,
        trades: [{ source: "chat", externalKey: entry.draftId, ...entry.trade }],
    };
}
