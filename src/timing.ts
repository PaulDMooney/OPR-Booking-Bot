/**
 * Compute the ET offset (ms) by comparing UTC and America/Toronto representations
 * of the same instant.
 */
function getETOffsetMs(): number {
  const now = new Date();
  const utcStr = now.toLocaleString("en-US", { timeZone: "UTC" });
  const etStr = now.toLocaleString("en-US", { timeZone: "America/Toronto" });
  return new Date(utcStr).getTime() - new Date(etStr).getTime();
}

/**
 * Convert a date/time string in ET to a UTC Date.
 */
function etToUtc(dateTimeStr: string): Date {
  const local = new Date(dateTimeStr);
  return new Date(local.getTime() + getETOffsetMs());
}

/**
 * Get current time parts in ET.
 */
function nowInET() {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return {
    year: parseInt(get("year")),
    month: parseInt(get("month")),
    day: parseInt(get("day")),
    hour: parseInt(get("hour")),
    minute: parseInt(get("minute")),
  };
}

/**
 * Parse a time-only string like "7:00" or "19:30" and return the next
 * occurrence of that time in ET as a UTC Date.
 */
function getNextTimeET(hour: number, minute: number): Date {
  const et = nowInET();

  let targetDay = et.day;
  if (
    et.hour > hour ||
    (et.hour === hour && et.minute >= minute)
  ) {
    targetDay += 1;
  }

  const dateStr = `${et.year}-${String(et.month).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
  return etToUtc(dateStr);
}

/**
 * Parse the --at argument. Supports:
 *   - Time only: "7:00", "19:30"
 *   - Full datetime: "2026-06-12T07:00" (interpreted as ET)
 * Returns the target as a UTC Date.
 */
export function parseTargetTime(atArg: string | undefined): Date {
  if (!atArg) {
    // Default: next 7:00 AM ET
    return getNextTimeET(7, 0);
  }

  // Check if it's a time-only format (H:MM or HH:MM)
  const timeOnly = /^(\d{1,2}):(\d{2})$/.exec(atArg);
  if (timeOnly) {
    const hour = parseInt(timeOnly[1]);
    const minute = parseInt(timeOnly[2]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      throw new Error(`Invalid time: ${atArg}`);
    }
    return getNextTimeET(hour, minute);
  }

  // Otherwise treat as a full datetime in ET (e.g. "2026-06-12T07:00")
  const parsed = new Date(atArg);
  if (isNaN(parsed.getTime())) {
    throw new Error(`Invalid datetime: ${atArg}. Use "HH:MM" or "YYYY-MM-DDTHH:MM"`);
  }
  return etToUtc(atArg);
}

export async function waitUntilTargetTime(
  target: Date,
  skipWait: boolean
): Promise<void> {
  if (skipWait) {
    console.log("--`runImmediately` flag set, skipping wait");
    return;
  }

  const now = Date.now();
  const msUntil = target.getTime() - now;

  if (msUntil <= 0) {
    console.log("Target time already passed, proceeding immediately");
    return;
  }

  const minutesUntil = Math.round(msUntil / 60000);
  console.log(`Waiting until ${target.toISOString()} (${minutesUntil} min from now)`);

  // Sleep until 5 seconds before
  const sleepMs = msUntil - 5000;
  if (sleepMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, sleepMs));
  }

  // Tight-poll for the remaining time
  console.log("Almost time... tight-polling");
  while (Date.now() < target.getTime()) {
    // Busy wait -- sub-millisecond precision
  }

  console.log("GO!");
}
