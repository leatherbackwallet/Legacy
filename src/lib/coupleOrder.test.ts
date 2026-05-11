import { describe, expect, it } from "vitest";
import { orderedPersonPair } from "@/lib/coupleOrder";

describe("orderedPersonPair", () => {
  it("orders UUID strings lexicographically", () => {
    const a = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const b = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    expect(orderedPersonPair(a, b)).toEqual([a, b]);
    expect(orderedPersonPair(b, a)).toEqual([a, b]);
  });
});
