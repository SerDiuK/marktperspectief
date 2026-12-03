"use server";

import { headers } from "next/headers";
import { db } from "@/db";
import { isSignedIn } from "@/lib/auth";
import { confirmDraft } from "@/mcp/chat";

export async function confirm(draftId: string) {
    if (!(await isSignedIn(await headers()))) throw new Error("Not signed in");

    try {
        const { status, report } = await confirmDraft(db, draftId, new Date());

        if (status === "applied") return { saved: true, message: "Saved." };
        if (status === "duplicate") return { saved: true, message: "Already saved." };

        return { saved: false, message: ["Not saved.", ...report.errors].join(" ") };
    } catch (error) {
        return { saved: false, message: error instanceof Error ? error.message : String(error) };
    }
}
