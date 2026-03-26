import { chromium } from "playwright";
import { loadConfig } from "./config.js";
import { parseTargetTime, waitUntilTargetTime } from "./timing.js";
import { SiteBooking } from "./booking.js";
import type { BookingResult } from "./types.js";

async function main() {
  const configPath = process.argv[2];
  if (!configPath) {
    console.error("Usage: npm start -- <config.json>");
    process.exit(1);
  }

  console.log("OPR Booking Bot starting...");
  const config = await loadConfig(configPath);
  const loadTime = parseTargetTime(config.loadAt, "6:58");
  const reserveTime = parseTargetTime(config.reserveAt, "7:00");

  const totalSites = config.campgrounds.reduce(
    (sum, cg) => sum + cg.preferredSites.length,
    0
  );
  console.log(
    `Loaded ${config.campgrounds.length} campground(s), ${totalSites} total site(s) to attempt`
  );
  console.log(`Phase 1 (load & select): ${loadTime.toISOString()}`);
  console.log(`Phase 2 (reserve):       ${reserveTime.toISOString()}`);

  console.log("Launching browser...");
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    slowMo: config.slowMo ?? 0,
    args: (config.devtools ?? false) ? ["--auto-open-devtools-for-tabs"] : [],
  });

  // Create one SiteBooking per campsite, each in its own browser context
  // so the server assigns each a unique session/cart (avoids session locking)
  const bookings: SiteBooking[] = [];
  for (const cg of config.campgrounds) {
    for (const site of cg.preferredSites) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      });
      const page = await context.newPage();
      bookings.push(new SiteBooking(page, cg.name, cg.url, site));
    }
  }

  console.log(`Opened ${bookings.length} tab(s)`);

  const runImmediately = config.runImmediately ?? false;

  // Phase 1: Wait for load time, then navigate and select sites
  console.log("\n--- Phase 1: Load pages & select sites ---");
  await waitUntilTargetTime(loadTime, runImmediately);

  console.log("Loading all pages and selecting sites in parallel...");
  const loadResults = await Promise.allSettled(
    bookings.map((b) => b.loadAndSelect())
  );

  // Report any failures from phase 1
  for (let i = 0; i < loadResults.length; i++) {
    const r = loadResults[i];
    if (r.status === "rejected") {
      const b = bookings[i];
      console.log(`  [FAIL] ${b.campground} / Site ${b.siteNumber} -- ${r.reason}`);
    }
  }

  // Phase 2: Wait for reserve time, then click Reserve on all tabs
  // When runImmediately is set, wait the delta between loadAt and reserveAt
  // so the two-phase timing can still be tested.
  console.log("\n--- Phase 2: Click Reserve ---");
  if (runImmediately) {
    const deltaMs = reserveTime.getTime() - loadTime.getTime();
    if (deltaMs > 0) {
      const countdownTarget = new Date(Date.now() + deltaMs);
      console.log(`runImmediately: waiting ${deltaMs}ms (loadAt→reserveAt delta)`);
      await waitUntilTargetTime(countdownTarget, false);
    }
  } else {
    await waitUntilTargetTime(reserveTime, false);
  }

  console.log("Clicking Reserve on all tabs in parallel...");
  const results = await Promise.allSettled(
    bookings.map((b) => b.reserve())
  );

  // Print summary
  console.log("\nResults Summary:");
  console.log("-".repeat(50));

  const bookingResults: BookingResult[] = [];
  for (const result of results) {
    if (result.status === "fulfilled") {
      bookingResults.push(result.value);
      const icon = result.value.success ? "OK" : "FAIL";
      console.log(
        `  [${icon}] ${result.value.campground} / Site ${result.value.site}${result.value.error ? ` -- ${result.value.error}` : ""}`
      );
    } else {
      console.log(`  [FAIL] Unexpected error: ${result.reason}`);
    }
  }

  const successCount = bookingResults.filter((r) => r.success).length;
  console.log("-".repeat(50));
  console.log(`  ${successCount}/${bookingResults.length} sites added to cart`);

  console.log(
    "\nBrowser left open -- log in and complete your booking manually."
  );
  console.log("Press Ctrl+C to exit when done.");

  // Keep the process alive
  await new Promise(() => {});
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
