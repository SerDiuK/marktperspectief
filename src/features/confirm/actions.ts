"use server";

import { headers } from "next/headers";
import { db } from "@/db";
import { isSignedIn } from "@/lib/auth";
import { confirmDraft } from "@/mcp/chat";

export async function confirm(draftId: string) {
    if (!(await isSignedIn(await headers()))) throw new Error("Not signed in");

    try {
        const { status, report } = await confirmDraft(db, draftId, new Date());

        if (status === "applied") return "Saved.";
        if (status === "duplicate") return "Already saved.";

        return report.errors[0] ?? "Not saved.";
    } catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}
