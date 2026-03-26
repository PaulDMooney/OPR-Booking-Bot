import type { Page } from "playwright";
import type { BookingResult } from "./types.js";

export class SiteBooking {
  readonly campground: string;
  readonly siteNumber: string;
  readonly url: string;
  readonly page: Page;

  constructor(page: Page, campground: string, url: string, siteNumber: string) {
    this.page = page;
    this.campground = campground;
    this.url = url;
    this.siteNumber = siteNumber;
  }

  get label(): string {
    return `[${this.campground} / Site ${this.siteNumber}]`;
  }

  /**
   * Phase 1: Navigate to the results page, find the site on the map, and click it.
   * Leaves the page ready with the site details panel open.
   */
  async loadAndSelect(): Promise<void> {
    console.log(`${this.label} Navigating to results page...`);
    const url = new URL(this.url);
    url.searchParams.delete("transactionLocationId");
    await this.page.goto(url.toString(), { waitUntil: "domcontentloaded" });

    console.log(`${this.label} Looking for site ${this.siteNumber}...`);

    const siteSelector = `svg[data-resource="${this.siteNumber}"]`;
    const siteElement = this.page.locator(siteSelector).first();

    await siteElement.waitFor({ timeout: 15000 });
    await siteElement.click();
    console.log(`${this.label} Clicked on site ${this.siteNumber}`);

    // Dismiss the cookie consent dialog if present
    const consentButton = this.page.locator("#consentButton");
    if (await consentButton.isVisible({ timeout: 1000 }).catch(() => false)) {
      await consentButton.click();
      console.log(`${this.label} Dismissed cookie consent dialog`);
    }

    // Wait for the Reserve button to appear so the panel is ready
    const reserveButton = this.page.locator("button#addToStay");
    await reserveButton.waitFor({ timeout: 60000 });
    console.log(`${this.label} Site selected, Reserve button visible -- ready`);
  }

  /**
   * Phase 2: Click the Reserve button and handle the result.
   */
  async reserve(): Promise<BookingResult> {
    try {
      await new Promise((r) => setTimeout(r, Math.random() * 500));

      const reserveButton = this.page.locator("button#addToStay");
      await reserveButton.waitFor({ timeout: 5000 });
      await reserveButton.click();
      console.log(`${this.label} Clicked Reserve button`);

      // Check for "Cannot Reserve" dialog or confirm button
      const cannotReserve = this.page.locator('h2:text("Cannot Reserve")');
      const confirmButton = this.page.locator("#confirmButton");

      const result = await Promise.race([
        cannotReserve.waitFor({ timeout: 10000 }).then(() => "cannot-reserve" as const),
        confirmButton.waitFor({ timeout: 10000 }).then(() => "confirm" as const),
      ]).catch(() => "neither" as const);

      if (result === "cannot-reserve") {
        console.log(`${this.label} ❌ Cannot Reserve dialog appeared`);
        return {
          campground: this.campground,
          site: this.siteNumber,
          success: false,
          error: "Cannot Reserve",
        };
      }

      if (result === "confirm") {
        await confirmButton.click();
        console.log(`${this.label} ✅ Successfully confirmed booking!`);
      } else {
        console.log(`${this.label} ✅ Successfully added to cart!`);
      }

      return { campground: this.campground, site: this.siteNumber, success: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.log(`${this.label} ❌ Failed: ${errorMsg}`);
      return {
        campground: this.campground,
        site: this.siteNumber,
        success: false,
        error: errorMsg,
      };
    }
  }
}
