import { Money } from "@/components/money";
import { SectionHeading } from "@/components/section-heading";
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

export function DraftDetails({
    entry,
    instrument,
    preview,
}: {
    entry: ChatEntry;
    instrument?: string;
    preview?: { totalEur: number; sharesAfter: number; warnings: string[] };
}) {
    if (entry.chat === "add") {
        const { trade } = entry;

        return (
            <>
                <SectionHeading as="h1" label={`${trade.side === "buy" ? "Buy" : "Sell"} · ${brokers[trade.broker]}`}>
                    {instrument}
                </SectionHeading>
                <Rows
                    rows={[
                        ["Date", formatDate(trade.tradeDate)],
                        ["Shares", formatShares(trade.quantity)],
                        ["Price", formatPrice(trade.price, trade.currency)],
                        ["Fees", <Money key="fees">{formatEur(trade.feesEur)}</Money>],
                        ...(preview
                            ? ([
                                  ["Total", <Money key="total">{formatEur(preview.totalEur)}</Money>],
                                  ["Shares after", formatShares(preview.sharesAfter)],
                              ] satisfies [string, React.ReactNode][])
                            : []),
                    ]}
                />
                {preview && preview.warnings.length > 0 && (
                    <ul className="flex flex-col gap-1 text-sm">
                        {preview.warnings.map((warning) => (
                            <li key={warning} className="border-l-2 border-current pl-2">
                                {warning}
                            </li>
                        ))}
                    </ul>
                )}
            </>
        );
    }

    if (entry.chat === "thesis") {
        const { thesis } = entry;

        return (
            <>
                <SectionHeading as="h1" label={<HoldingType type={thesis.type} />}>
                    {instrument}
                </SectionHeading>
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
            <div key={added.id} className="flex flex-col gap-4">
                <SectionHeading as="h1" label="New instrument">
                    {added.name}
                </SectionHeading>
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
