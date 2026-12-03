export function returnPath(search: string, origin: string) {
    const next = new URLSearchParams(search).get("next");

    if (!next || !URL.canParse(next, origin)) return "/";

    const url = new URL(next, origin);

    return url.origin === origin ? url.pathname + url.search : "/";
}
