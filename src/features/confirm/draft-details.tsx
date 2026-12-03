import { Money } from "@/components/money";
import { HoldingType } from "@/features/portfolio/holding-type";
import { formatDate, formatEur, formatPrice, formatShares } from "@/lib/format";
import type { ChatEntry } from "@/lib/schemas";

const brokers = { degiro: "DEGIRO", saxo: "Saxo" };

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
    return (
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm tabular-nums">
            {rows.map(([term, value]) => (
                <div key={term} className="contents">
                    <dt className="text-muted-foreground">{term}</dt>
                    <dd>{value}</dd>
                </div>
            ))}
        </dl>
    );
}

export function DraftDetails({ entry, instrument }: { entry: ChatEntry; instrument?: string }) {
    if (entry.chat === "add") {
        const { trade } = entry;

        return (
            <>
                <p className="type-label">
                    {trade.side === "buy" ? "Buy" : "Sell"} · {brokers[trade.broker]}
                </p>
                <h1 className="type-section">{instrument}</h1>
                <Rows
                    rows={[
                        ["Date", formatDate(trade.tradeDate)],
                        ["Shares", formatShares(trade.quantity)],
                        ["Price", formatPrice(trade.price, trade.currency)],
                        ["Fees", <Money key="fees">{formatEur(trade.feesEur)}</Money>],
                    ]}
                />
            </>
        );
    }

    if (entry.chat === "thesis") {
        const { thesis } = entry;

        return (
            <>
                <HoldingType type={thesis.type} />
                <h1 className="type-section">{instrument}</h1>
                {thesis.pillars.length > 0 && (
                    <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
                        {thesis.pillars.map((pillar) => (
                            <li key={pillar.claim}>
                                {pillar.claim}
                                <div className="text-note text-muted-foreground">Wrong if {pillar.wrongIf}</div>
                            </li>
                        ))}
                    </ol>
                )}
                <p className="text-sm">{thesis.reason}</p>
            </>
        );
    }

    if (entry.chat === "instruments") {
        return entry.instruments.map((added) => (
            <div key={added.id} className="flex flex-col gap-3">
                <p className="type-label">New instrument</p>
                <h1 className="type-section">{added.name}</h1>
                <Rows
                    rows={[
                        ["ISIN", added.isin],
                        ["Yahoo symbol", added.yahooSymbol ?? "none"],
                        ["Currency", added.currency],
                        ...entry.aliases
                            .filter(({ kind, instrumentId }) => kind === "option_code" && instrumentId === added.id)
                            .map(({ value }): [string, string] => ["DEGIRO option code", value]),
                    ]}
                />
            </div>
        ));
    }

    return null;
}
