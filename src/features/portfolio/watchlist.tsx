import { SectionHeading } from "@/components/section-heading";
import { Table, TableCell, TableHead, TableHeader, TableRow } from "@/components/table";
import { formatPercent, formatPrice } from "@/lib/format";
import type { Watched } from "@/lib/portfolio/watchlist";
import { HoldingType } from "./holding-type";
import { HoldingLink } from "./holdings-table";

export function Watchlist({ watched }: { watched: Watched[] }) {
    return (
        <section className="flex flex-col gap-4">
            <SectionHeading>Watchlist</SectionHeading>
            <Table className="min-w-175">
                <TableHeader>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Buy below</TableHead>
                    <TableHead className="text-right">Distance</TableHead>
                </TableHeader>
                <tbody>
                    {watched.map((row) => (
                        <TableRow key={row.instrumentId} variant="link">
                            <TableCell>
                                <HoldingLink instrumentId={row.instrumentId}>
                                    <span className="block text-base font-semibold">{row.name}</span>
                                </HoldingLink>
                            </TableCell>
                            <TableCell>{row.type && <HoldingType type={row.type} />}</TableCell>
                            <TableCell className="text-right">
                                {row.price === null ? "—" : formatPrice(row.price, row.currency)}
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">
                                {formatPrice(row.buyPrice, row.currency)}
                            </TableCell>
                            <TableCell className="text-right font-semibold">
                                {row.distance === null ? (
                                    "—"
                                ) : row.distance <= 0 ? (
                                    <span className="text-positive">In range</span>
                                ) : (
                                    `${formatPercent(row.distance, { digits: 0 })} above`
                                )}
                            </TableCell>
                        </TableRow>
                    ))}
                </tbody>
            </Table>
        </section>
    );
}
