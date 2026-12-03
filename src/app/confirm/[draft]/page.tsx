import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import { ConfirmForm } from "@/features/confirm/confirm-form";
import { DraftDetails } from "@/features/confirm/draft-details";
import { SiteHeader } from "@/features/site-header/site-header";
import { isSignedIn } from "@/lib/auth";
import { readDraft } from "@/mcp/chat";

export default function ConfirmPage({ params }: PageProps<"/confirm/[draft]">) {
    return (
        <>
            <SiteHeader />
            <main className="mx-auto w-full max-w-300 px-4 py-9 md:px-10">
                <div className="flex max-w-md flex-col gap-4">
                    <Suspense fallback={<p className="type-label">Loading…</p>}>
                        <Draft params={params} />
                    </Suspense>
                </div>
            </main>
        </>
    );
}

async function Draft({ params }: Pick<PageProps<"/confirm/[draft]">, "params">) {
    if (!(await isSignedIn(await headers()))) redirect("/login");

    const { draft: draftId } = await params;
    const draft = await readDraft(db, draftId, new Date());

    if (!draft || draft.saved) {
        return (
            <p className="border-t-2 border-foreground pt-3.5 text-sm">
                {draft ? "Already saved." : "This draft has expired. Ask Claude for a new one."}
            </p>
        );
    }

    return (
        <>
            <DraftDetails entry={draft.entry} instrument={draft.instrument} preview={draft.preview} />
            {draft.error ? (
                <p className="text-sm text-destructive">{draft.error}</p>
            ) : (
                <ConfirmForm draftId={draftId} />
            )}
        </>
    );
}
