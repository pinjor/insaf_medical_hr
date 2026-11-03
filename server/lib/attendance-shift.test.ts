import { describe, expect, it } from "vitest";
import { evaluateAttendanceStatus, mergePunchSpan, shiftBoundsFromTemplate } from "./attendance-shift.js";
import { normalizeShiftTimeFragment } from "./attendance-time.js";

describe("normalizeShiftTimeFragment", () => {
  it("pads single-digit hours", () => {
    expect(normalizeShiftTimeFragment("9:00:00")).toBe("09:00:00");
  });
});

describe("shiftBoundsFromTemplate", () => {
  it("uses Asia/Dhaka for 09:00 wall clock", () => {
    const { start } = shiftBoundsFromTemplate("2026-06-03", "09:00:00", "22:00:00");
    expect(start.toISOString()).toBe("2026-06-03T03:00:00.000Z");
  });

  it("extends end to next day for night shift", () => {
    const { start, end } = shiftBoundsFromTemplate("2026-05-18", "22:00:00", "06:00:00");
    expect(end.getTime() - start.getTime()).toBeGreaterThan(7 * 3600 * 1000);
  });
});

describe("evaluateAttendanceStatus", () => {
  const morningBounds = shiftBoundsFromTemplate("2026-05-18", "09:00:00", "17:00:00");
  const morning = {
    shift_id: "1",
    shift_name: "Morning",
    start_time: morningBounds.start,
    end_time: morningBounds.end,
    shift_date: "2026-05-18",
  };

  it("marks late when clock-in after grace", () => {
    const cin = new Date(`${morning.shift_date}T09:30:00+06:00`);
    const status = evaluateAttendanceStatus({
      shift: morning,
      clockIn: cin.toISOString(),
      gracePeriodMinutes: 15,
    });
    expect(status).toBe("late");
  });

  it("marks present when on time", () => {
    const cin = new Date(`${morning.shift_date}T09:05:00+06:00`);
    const status = evaluateAttendanceStatus({
      shift: morning,
      clockIn: cin.toISOString(),
      gracePeriodMinutes: 15,
    });
    expect(status).toBe("present");
  });

  it("marks early-leave when leaving too early", () => {
    const cin = new Date(`${morning.shift_date}T09:00:00+06:00`);
    const cout = new Date(`${morning.shift_date}T15:00:00+06:00`);
    const status = evaluateAttendanceStatus({
      shift: morning,
      clockIn: cin.toISOString(),
      clockOut: cout.toISOString(),
      earlyLeaveMarginMinutes: 15,
    });
    expect(status).toBe("early-leave");
  });
});

describe("mergePunchSpan", () => {
  it("treats a single punch as clock-in only", () => {
    const r = mergePunchSpan(null, { min: "2026-11-03T03:14:52Z", max: "2026-11-03T03:14:52Z" });
    expect(r.clockOut).toBeNull();
    expect(r.hoursWorked).toBeNull();
  });

  it("ignores a second punch within the gap", () => {
    const r = mergePunchSpan(null, { min: "2026-11-03T04:01:33Z", max: "2026-11-03T04:01:35Z" });
    expect(r.clockOut).toBeNull();
  });

  it("merges a later punch with the stored clock-in", () => {
    const r = mergePunchSpan(
      { clock_in: "2026-11-03T03:00:00Z", clock_out: null },
      { min: "2026-11-03T11:30:00Z", max: "2026-11-03T11:30:00Z" }
    );
    expect(r.clockIn).toBe("2026-11-03T03:00:00.000Z");
    expect(r.clockOut).toBe("2026-11-03T11:30:00.000Z");
    expect(r.hoursWorked).toBe(8.5);
  });

  it("fixes a stored clock-out equal to clock-in", () => {
    const r = mergePunchSpan(
      { clock_in: "2026-11-03T03:07:09Z", clock_out: "2026-11-03T03:07:09Z" },
      { min: "2026-11-03T03:07:09Z", max: "2026-11-03T03:07:09Z" }
    );
    expect(r.clockOut).toBeNull();
  });
});
