import logUpdate from "log-update";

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
    second: parseInt(get("second")),
  };
}

/**
 * Parse a time-only string like "7:00" or "19:30" and return the next
 * occurrence of that time in ET as a UTC Date.
 */
function getNextTimeET(hour: number, minute: number, second: number = 0): Date {
  const et = nowInET();

  let targetDay = et.day;
  const nowTotal = et.hour * 3600 + et.minute * 60 + et.second;
  const targetTotal = hour * 3600 + minute * 60 + second;
  if (nowTotal >= targetTotal) {
    targetDay += 1;
  }

  const dateStr = `${et.year}-${String(et.month).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`;
  return etToUtc(dateStr);
}

/**
 * Parse the --at argument. Supports:
 *   - Time only: "7:00", "19:30"
 *   - Full datetime: "2026-06-12T07:00" (interpreted as ET)
 * Returns the target as a UTC Date.
 */
export function parseTargetTime(atArg: string | undefined, defaultTime: string = "7:00"): Date {
  if (!atArg) {
    atArg = defaultTime;
  }

  // Check if it's a time-only format (H:MM, HH:MM, H:MM:SS, or HH:MM:SS)
  const timeOnly = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(atArg);
  if (timeOnly) {
    const hour = parseInt(timeOnly[1]);
    const minute = parseInt(timeOnly[2]);
    const second = timeOnly[3] ? parseInt(timeOnly[3]) : 0;
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
      throw new Error(`Invalid time: ${atArg}`);
    }
    return getNextTimeET(hour, minute, second);
  }

  // Otherwise treat as a full datetime in ET (e.g. "2026-06-12T07:00")
  const parsed = new Date(atArg);
  if (isNaN(parsed.getTime())) {
    throw new Error(`Invalid datetime: ${atArg}. Use "HH:MM", "HH:MM:SS", or "YYYY-MM-DDTHH:MM"`);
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

  console.log(`Waiting until ${target.toISOString()}`);

  // Countdown by seconds, overwriting the same line, until 5s remain
  while (target.getTime() - Date.now() > 5000) {
    const remaining = Math.ceil((target.getTime() - Date.now()) / 1000);
    const h = String(Math.floor(remaining / 3600)).padStart(2, "0");
    const m = String(Math.floor((remaining % 3600) / 60)).padStart(2, "0");
    const s = String(remaining % 60).padStart(2, "0");
    logUpdate(`  T-minus ${h}:${m}:${s}`);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  // Tight-poll for the remaining time
  logUpdate.done();
  console.log("  Almost time... tight-polling");
  while (Date.now() < target.getTime()) {
    // Busy wait -- sub-millisecond precision
  }

  console.log("GO!");
}
