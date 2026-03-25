import type { Page } from "playwright";
import type { BookingResult } from "./types.js";

/**
 * Attempt to reserve a specific site on a results page.
 * Each call operates on its own tab (Page) and targets one site.
 */
export async function attemptBooking(
  page: Page,
  campgroundName: string,
  campgroundUrl: string,
  siteNumber: string
): Promise<BookingResult> {
  const label = `[${campgroundName} / Site ${siteNumber}]`;

  try {
    await new Promise((r) => setTimeout(r, Math.random() * 500));
    console.log(`${label} Navigating to results page...`);
    const url = new URL(campgroundUrl);
    url.searchParams.delete("transactionLocationId");
    await page.goto(url.toString(), { waitUntil: "domcontentloaded" });

    console.log(`${label} Looking for site ${siteNumber}...`);

    // Each site on the Leaflet map has an SVG marker with a data-resource
    // attribute matching the human-readable site number. The clickable
    // Leaflet marker is the parent div.
    const siteSelector = `svg[data-resource="${siteNumber}"]`;
    const siteElement = page.locator(siteSelector).first();

    await siteElement.waitFor({ timeout: 15000 });
    await siteElement.click();
    console.log(`${label} Clicked on site ${siteNumber}`);

    // Dismiss the cookie consent dialog if present
    const consentButton = page.locator("#consentButton");
    if (await consentButton.isVisible({ timeout: 1000 }).catch(() => false)) {
      await consentButton.click();
      console.log(`${label} Dismissed cookie consent dialog`);
    }

    await new Promise((r) => setTimeout(r, Math.random() * 500));

    // The site details panel has a "Reserve" button with id="addToStay"
    const reserveButton = page.locator("button#addToStay");

    await reserveButton.waitFor({ timeout: 60000 });
    await reserveButton.click();
    console.log(`${label} Clicked Reserve button`);

    // Check for "Cannot Reserve" dialog or confirm button
    const cannotReserve = page.locator('h2:text("Cannot Reserve")');
    const confirmButton = page.locator("#confirmButton");

    const result = await Promise.race([
      cannotReserve.waitFor({ timeout: 10000 }).then(() => "cannot-reserve" as const),
      confirmButton.waitFor({ timeout: 10000 }).then(() => "confirm" as const),
    ]).catch(() => "neither" as const);

    if (result === "cannot-reserve") {
      console.log(`${label} ❌ Cannot Reserve dialog appeared`);
      return {
        campground: campgroundName,
        site: siteNumber,
        success: false,
        error: "Cannot Reserve",
      };
    }

    if (result === "confirm") {
      await confirmButton.click();
      console.log(`${label} ✅ Successfully confirmed booking!`);
    } else {
      console.log(`${label} ✅ Successfully added to cart!`);
    }

    return { campground: campgroundName, site: siteNumber, success: true };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.log(`${label} ❌ Failed: ${errorMsg}`);
    return {
      campground: campgroundName,
      site: siteNumber,
      success: false,
      error: errorMsg,
    };
  }
}