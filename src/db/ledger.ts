import { and, asc, eq, isNull } from "drizzle-orm";
import type { Db, Tx } from "./connect";
import { optionTrades, transactions } from "./schema";

export function getEffectiveTrades(db: Db | Tx) {
    return db
        .select()
        .from(transactions)
        .where(and(isNull(transactions.voidedAt), isNull(transactions.supersededBy)))
        .orderBy(asc(transactions.tradeDate), asc(transactions.tradeTime), asc(transactions.id));
}

export function getPendingChatTrades(db: Db | Tx) {
    return db
        .select()
        .from(transactions)
        .where(and(eq(transactions.source, "chat"), isNull(transactions.voidedAt), isNull(transactions.supersededBy)));
}

export function getOptionTrades(db: Db | Tx) {
    return db
        .select()
        .from(optionTrades)
        .where(and(isNull(optionTrades.voidedAt), isNull(optionTrades.supersededBy)))
        .orderBy(asc(optionTrades.tradeDate), asc(optionTrades.id));
}

export function getPendingChatPuts(db: Db | Tx) {
    return db
        .select()
        .from(optionTrades)
        .where(and(eq(optionTrades.source, "chat"), isNull(optionTrades.voidedAt), isNull(optionTrades.supersededBy)));
}
