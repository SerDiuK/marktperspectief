import { expect, it } from "vitest";
import { returnPath } from "./return-path";

const origin = "https://marktperspectief.example";

it("returns to a path on this site, and home from a link that leaves it once the browser drops a tab", () => {
    expect(returnPath("?next=%2Fconfirm%2Fabc%3Fx%3D1", origin)).toBe("/confirm/abc?x=1");
    expect(returnPath("?next=%2F%09%2Fevil.example", origin)).toBe("/");
});
