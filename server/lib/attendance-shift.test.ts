import { describe, expect, it } from "vitest";
import { evaluateAttendanceStatus, shiftBoundsFromTemplate } from "./attendance-shift.js";

describe("shiftBoundsFromTemplate", () => {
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
