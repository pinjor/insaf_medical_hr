import { describe, expect, it } from "vitest";
import {
  buildPermanentComponentTotals,
  calcComponentAmount,
  parsePeriodMonthYear,
} from "./payroll-calculations.js";

describe("parsePeriodMonthYear", () => {
  it("parses YYYY-MM-DD", () => {
    expect(parsePeriodMonthYear("2026-05-31")).toEqual({ month: 5, year: 2026 });
  });
});

describe("calcComponentAmount", () => {
  it("fixed amount", () => {
    expect(calcComponentAmount("fixed", 5000, 40000)).toBe(5000);
  });

  it("percentage on basic", () => {
    expect(
      calcComponentAmount("percentage", 10, 50000, { percentageBase: "basic", grossForPercentage: 70000 })
    ).toBe(5000);
  });

  it("percentage on gross", () => {
    expect(
      calcComponentAmount("percentage", 100, 50000, { percentageBase: "gross", grossForPercentage: 65000 })
    ).toBe(65000);
  });
});

describe("buildPermanentComponentTotals", () => {
  it("sums recurring earnings into recurringGross", () => {
    const result = buildPermanentComponentTotals(
      [
        {
          id: "a",
          name: "HRA",
          type: "earning",
          calculation_type: "percentage",
          value: 20,
        },
      ],
      100000
    );
    expect(result.earnings).toBe(20000);
    expect(result.recurringGross).toBe(120000);
    expect(result.detail[0].source).toBe("recurring");
  });
});
