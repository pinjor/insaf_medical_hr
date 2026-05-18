export const toPayrollNum = (value: unknown): number => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export type PercentageBase = "basic" | "gross";

export function parsePeriodMonthYear(dateStr: string): { month: number; year: number } {
  const parts = String(dateStr || "").slice(0, 10).split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    const d = new Date();
    return { month: d.getMonth() + 1, year: d.getFullYear() };
  }
  return { month, year };
}

export function calcComponentAmount(
  calculationType: string,
  rawValue: number,
  basic: number,
  options?: { percentageBase?: PercentageBase; grossForPercentage?: number }
): number {
  const raw = toPayrollNum(rawValue);
  if (calculationType === "percentage") {
    const base =
      options?.percentageBase === "gross"
        ? toPayrollNum(options.grossForPercentage ?? basic)
        : toPayrollNum(basic);
    return Number(((base * raw) / 100).toFixed(2));
  }
  return Number(raw.toFixed(2));
}

export type PayrollComponentRow = {
  id: string;
  name: string;
  type: string;
  calculation_type: string;
  value: number;
  assigned_value?: number | null;
  percentage_base?: string | null;
};

export function buildPermanentComponentTotals(
  rows: PayrollComponentRow[],
  basic: number
): {
  detail: Array<Record<string, unknown>>;
  earnings: number;
  deductions: number;
  recurringGross: number;
} {
  let earnings = 0;
  let deductions = 0;
  const detail = rows.map((c) => {
    const raw = c.assigned_value == null ? c.value : c.assigned_value;
    const pctBase = (c.percentage_base === "gross" ? "gross" : "basic") as PercentageBase;
    const amount = calcComponentAmount(c.calculation_type, toPayrollNum(raw), basic, {
      percentageBase: pctBase,
      grossForPercentage: basic,
    });
    if (c.type === "earning") earnings += amount;
    if (c.type === "deduction") deductions += amount;
    return {
      component_id: c.id,
      component_name: c.name,
      type: c.type,
      calculation_type: c.calculation_type,
      value: raw,
      amount,
      source: "recurring",
    };
  });
  return {
    detail,
    earnings,
    deductions,
    recurringGross: basic + earnings,
  };
}
