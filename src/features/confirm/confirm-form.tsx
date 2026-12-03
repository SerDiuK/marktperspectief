"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { confirm } from "./actions";

export function ConfirmForm({ draftId }: { draftId: string }) {
    const [outcome, formAction, pending] = useActionState(() => confirm(draftId), null);

    if (outcome) {
        return (
            <p role="status" className={outcome.saved ? "text-sm" : "text-sm text-destructive"}>
                {outcome.message}
            </p>
        );
    }

    return (
        <form action={formAction}>
            <Button variant="primary" type="submit" disabled={pending}>
                {pending ? "Saving…" : "Confirm"}
            </Button>
        </form>
    );
}
