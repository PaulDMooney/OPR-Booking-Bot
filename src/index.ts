import type { Page } from "playwright";
import { chromium } from "playwright";
import { loadConfig } from "./config.js";
import { parseTargetTime, waitUntilTargetTime } from "./timing.js";
import { attemptBooking } from "./booking.js";
import type { BookingResult } from "./types.js";

async function main() {
  const configPath = process.argv[2];
  if (!configPath) {
    console.error("Usage: npm start -- <config.json>");
    process.exit(1);
  }

  console.log("OPR Booking Bot starting...");
  const config = await loadConfig(configPath);
  const targetTime = parseTargetTime(config.at);

  const totalSites = config.campgrounds.reduce(
    (sum, cg) => sum + cg.preferredSites.length,
    0
  );
  console.log(
    `Loaded ${config.campgrounds.length} campground(s), ${totalSites} total site(s) to attempt`
  );

  console.log("Launching browser...");
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    slowMo: config.slowMo ?? 0,
    args: ["--auto-open-devtools-for-tabs"],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });

  // Open one tab per campsite
  const tasks: {
    page: Page;
    campgroundName: string;
    url: string;
    site: string;
  }[] = [];

  for (const cg of config.campgrounds) {
    for (const site of cg.preferredSites) {
      const page = await context.newPage();
      tasks.push({ page, campgroundName: cg.name, url: cg.url, site });
    }
  }

  console.log(`Opened ${tasks.length} tab(s)`);

  // Wait for target time
  await waitUntilTargetTime(targetTime, config.runImmediately ?? false);

  // Launch all booking attempts in parallel
  console.log("Attempting all bookings in parallel...");
  const results = await Promise.allSettled(
    tasks.map((t) => attemptBooking(t.page, t.campgroundName, t.url, t.site))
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
