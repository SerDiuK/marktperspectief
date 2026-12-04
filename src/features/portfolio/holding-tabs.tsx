"use client";

import { useState } from "react";
import { Segments } from "@/components/segments";

type View = "overview" | "history";

const views: [View, string][] = [
    ["overview", "Overview"],
    ["history", "History"],
];

export function HoldingTabs({ overview, history }: { overview: React.ReactNode; history: React.ReactNode }) {
    const [view, setView] = useState<View>("overview");

    return (
        <>
            <Segments label="View" options={views} value={view} onPick={setView} />
            <div className={view === "overview" ? "contents" : "hidden"}>{overview}</div>
            <div className={view === "history" ? "contents" : "hidden"}>{history}</div>
        </>
    );
}
