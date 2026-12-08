import { Change } from "@/components/change";
import { Clamp } from "@/components/clamp";
import { Money } from "@/components/money";
import { Table, TableCell, TableHead, TableHeader, TableRow } from "@/components/table";
import {
    formatDate,
    formatEur,
    formatListing,
    formatMonthRange,
    formatNumber,
    formatPercent,
    formatPrice,
    formatRate,
    formatShares,
} from "@/lib/format";
import type { Holding } from "@/lib/portfolio/holding";
import { HoldingAsk } from "./holding-ask";
import { HoldingChart } from "./holding-chart";
import { HoldingTabs } from "./holding-tabs";
import { HoldingType } from "./holding-type";

type Entry = Holding["entries"][number];

type Valuation = NonNullable<Holding["valuation"]>;

const kinds: Record<Entry["kind"], string> = {
    buy: "Buy",
    sell: "Sell",
    transfer_in: "Transfer in",
    transfer_out: "Transfer out",
    stock_dividend: "Stock dividend",
    dividend: "Dividend",
};

const brokers: Record<Entry["broker"], string> = {
    binck: "Binck",
    degiro: "DEGIRO",
    saxo: "Saxo",
};

const cases = [
    ["pessimistic", "Pessimistic"],
    ["realistic", "Realistic"],
    ["optimistic", "Optimistic"],
] as const;

const methods: Record<Valuation["method"], string> = {
    owner_earnings: "Owner earnings",
    mid_cycle: "Mid-cycle earnings",
    nav_discount: "NAV discount",
    dividends: "Dividends",
    other: "Other",
};

const inputs = new Map<string, { label: string; format: (value: number, currency: string) => string }>([
    ["ownerEarnings", { label: "Owner earnings", format: formatPrice }],
    ["growth", { label: "Growth", format: formatRate }],
    ["terminalGrowth", { label: "Terminal growth", format: formatRate }],
    ["eps", { label: "EPS", format: formatPrice }],
    ["pe", { label: "P/E", format: (value) => `${formatNumber(value)}×` }],
    ["nav", { label: "NAV", format: formatPrice }],
    ["discount", { label: "Discount", format: formatRate }],
    ["dividend", { label: "Dividend", format: formatPrice }],
]);

function ValuationTable({
    valuation: { date, method, discountRate, cases: values, actions },
    currency,
    close,
    held,
}: {
    valuation: Valuation;
    currency: string;
    close: number | undefined;
    held: boolean;
}) {
    const names = [...new Set(cases.flatMap(([key]) => Object.keys(values[key].inputs)))];

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-4">
                <h3 className="type-subsection">Valuation</h3>
                <span className="type-label">{formatDate(date)}</span>
            </div>
            <Table size="sm">
                <TableHeader>
                    <TableHead>
                        {methods[method]} at {formatRate(discountRate)}
                    </TableHead>
                    {cases.map(([key, label]) => (
                        <TableHead key={key} className="text-right">
                            {label}
                        </TableHead>
                    ))}
                </TableHeader>
                <tbody>
                    <TableRow className="font-semibold">
                        <TableCell>Value</TableCell>
                        {cases.map(([key]) => (
                            <TableCell key={key} className="text-right">
                                {formatPrice(values[key].value, currency)}
                            </TableCell>
                        ))}
                    </TableRow>
                    {close !== undefined && (
                        <TableRow className="font-semibold">
                            <TableCell>From {formatPrice(close, currency)}</TableCell>
                            {cases.map(([key]) => {
                                const upside = Math.round((values[key].value / close - 1) * 100) / 100;

                                return (
                                    <TableCell key={key} className="text-right">
                                        <Change value={upside}>
                                            {formatPercent(upside, { digits: 0, signed: true })}
                                        </Change>
                                    </TableCell>
                                );
                            })}
                        </TableRow>
                    )}
                    {names.map((name) => {
                        const { label, format } = inputs.get(name) ?? { label: name, format: formatNumber };

                        return (
                            <TableRow key={name} className="text-muted-foreground">
                                <TableCell>{label}</TableCell>
                                {cases.map(([key]) => {
                                    const input = values[key].inputs[name];

                                    return (
                                        <TableCell key={key} className="text-right">
                                            {input === undefined ? "—" : format(input, currency)}
                                        </TableCell>
                                    );
                                })}
                            </TableRow>
                        );
                    })}
                </tbody>
            </Table>
            {actions.length > 0 && (
                <ul className="flex flex-col gap-1 text-note">
                    {actions.map(({ side, price, shares, until, when }, index) => (
                        <li key={index}>
                            {side === "sell" ? (shares ? "Sell" : "Sell all") : held ? "Add" : "Buy"}{" "}
                            {side === "sell" ? "at" : "below"} {formatPrice(price, currency)}
                            {shares !== undefined && (
                                <>
                                    {" · "}
                                    <Money>{formatShares(shares)}</Money> {shares === 1 ? "share" : "shares"}
                                </>
                            )}
                            {until && ` · until ${formatDate(until)}`}
                            {when && ` · ${when}`}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5 border-t border-input pt-2.5">
            <dt className="type-label">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{children}</dd>
        </div>
    );
}

export function HoldingPanel({
    holding: { instrumentId, name, symbol, currency, closes, entries, position, periods, valuation, thesis },
    askable,
}: {
    holding: Holding;
    askable: boolean;
}) {
    const listing = formatListing(symbol);
    const last = closes.at(-1);
    const previous = closes.at(-2);
    const priced = closes.length > 1;
    const trades = entries.flatMap(({ date, kind, price }) =>
        (kind === "buy" || kind === "sell") && price !== null ? [{ date, side: kind, price }] : [],
    );
    const realised = periods.reduce((sum, { realisedEur }) => sum + realisedEur, 0);
    const overview = (
        <>
            {(position || periods.length > 0) && (
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4.5 sm:grid-cols-3">
                    {position ? (
                        <>
                            <Stat label="Value">
                                {position.valueEur === null ? (
                                    "—"
                                ) : (
                                    <Money>{formatEur(position.valueEur, { digits: 0 })}</Money>
                                )}
                            </Stat>
                            <Stat label="Shares">
                                <Money>{formatShares(position.shares)}</Money>
                            </Stat>
                            <Stat label="Avg cost">{formatPrice(position.avgPrice, currency)}</Stat>
                            <Stat label="Unrealised">
                                {position.unrealisedEur === null || position.unrealisedPct === null ? (
                                    "—"
                                ) : (
                                    <Change value={position.unrealisedEur}>
                                        <Money>{formatEur(position.unrealisedEur, { digits: 0, signed: true })}</Money>{" "}
                                        {formatPercent(position.unrealisedPct, { signed: true })}
                                    </Change>
                                )}
                            </Stat>
                            <Stat label="Weight">
                                {position.weight === null ? "—" : formatPercent(position.weight)}
                            </Stat>
                            <Stat label="Est. dividend">
                                {position.estimatedDividendEur ? (
                                    <Money>{formatEur(position.estimatedDividendEur, { digits: 0 })}</Money>
                                ) : (
                                    "—"
                                )}
                            </Stat>
                        </>
                    ) : (
                        <>
                            <Stat label="Realised">
                                <Change value={realised}>
                                    <Money>{formatEur(realised, { digits: 0, signed: true })}</Money>
                                </Change>
                            </Stat>
                            <Stat label="Held">
                                {periods.map(({ from, to }) => (
                                    <span key={from} className="block">
                                        {formatMonthRange(from, to)}
                                    </span>
                                ))}
                            </Stat>
                        </>
                    )}
                </dl>
            )}
            {valuation && (
                <ValuationTable
                    valuation={valuation}
                    currency={currency}
                    close={last?.close}
                    held={Boolean(position)}
                />
            )}
            {thesis && (
                <div className="flex flex-col gap-3">
                    <div className="flex items-baseline justify-between gap-4">
                        <h3 className="type-subsection">Thesis</h3>
                        <span className="type-label">{formatDate(thesis.date)}</span>
                    </div>
                    <Clamp>{thesis.reason}</Clamp>
                    {thesis.pillars.length > 0 && (
                        <Table size="sm">
                            <TableHeader>
                                <TableHead className="w-1/2">Pillar</TableHead>
                                <TableHead className="w-1/2">Wrong if</TableHead>
                            </TableHeader>
                            <tbody>
                                {thesis.pillars.map(({ claim, wrongIf }) => (
                                    <TableRow key={claim} className="align-top">
                                        <TableCell>{claim}</TableCell>
                                        <TableCell className="text-muted-foreground">{wrongIf}</TableCell>
                                    </TableRow>
                                ))}
                            </tbody>
                        </Table>
                    )}
                </div>
            )}
        </>
    );
    const history = (
        <>
            {priced && (
                <div className="shrink-0">
                    <HoldingChart name={name} currency={currency} closes={closes} trades={trades} />
                </div>
            )}
            {entries.length > 0 && (
                <div className="flex min-h-60 flex-1 flex-col gap-2">
                    <h3 className="type-subsection">Transactions</h3>
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                        <Table size="sm">
                            <TableHeader className="sr-only">
                                <TableHead>Date</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Shares and price</TableHead>
                                <TableHead>Amount</TableHead>
                            </TableHeader>
                            <tbody>
                                {entries.map((entry, index) => (
                                    <TableRow key={`${entry.date}-${index}`}>
                                        <TableCell className="text-muted-foreground">
                                            {formatDate(entry.date)}
                                            <span className="block text-xs">{brokers[entry.broker]}</span>
                                        </TableCell>
                                        <TableCell
                                            className={`font-semibold ${entry.kind === "buy" ? "text-foreground" : "text-muted-foreground"}`}
                                        >
                                            {kinds[entry.kind]}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            {entry.shares !== null && <Money>{formatShares(entry.shares)}</Money>}
                                            {entry.price !== null && ` × ${formatPrice(entry.price, currency)}`}
                                        </TableCell>
                                        <TableCell className="text-right font-bold">
                                            {entry.eur !== null && <Money>{formatEur(entry.eur)}</Money>}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </tbody>
                        </Table>
                    </div>
                </div>
            )}
        </>
    );
    const details = (
        <>
            {last && (
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5 border-t-2 border-foreground pt-3.5">
                    <span className="type-kpi tabular-nums">{formatPrice(last.close, currency)}</span>
                    {previous && (
                        <span className="font-semibold tabular-nums">
                            <Change value={last.close - previous.close}>
                                {formatPercent(last.close / previous.close - 1, {
                                    digits: 2,
                                    signed: true,
                                })}
                            </Change>
                        </span>
                    )}
                </div>
            )}
            <HoldingTabs overview={overview} history={history} />
        </>
    );

    const title = (
        <div className="flex min-w-0 flex-1 flex-col gap-2">
            {listing && <span className="type-label">{listing}</span>}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h2 className="type-section">{name}</h2>
                {thesis && <HoldingType type={thesis.type} size="large" />}
            </div>
        </div>
    );

    return askable ? (
        <HoldingAsk title={title} instrumentId={instrumentId} name={name} hasThesis={Boolean(thesis)}>
            {details}
        </HoldingAsk>
    ) : (
        <>
            <div className="flex pr-12">{title}</div>
            {details}
        </>
    );
}
