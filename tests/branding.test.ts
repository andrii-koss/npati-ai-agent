import { brandConfig } from "@npati/branding";
import { describe, expect, it } from "vitest";

describe("branding boundary", () => {
  it("loads the centralized Npati identity", () => {
    expect(brandConfig).toMatchObject({
      name: "Npati Agent",
      shortName: "Npati",
      description: "AI Business Agent",
    });
    expect(brandConfig.colors.accent).toBe("#e11d2e");
  });
});

