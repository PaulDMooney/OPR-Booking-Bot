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

    // Wait for the Reserve button if it's available (it may not appear until
    // reservation time, so don't fail if it's missing — Phase 2 will wait for it)
    const reserveButton = this.page.locator("button#addToStay");
    const reserveVisible = await reserveButton
      .waitFor({ timeout: 10000 })
      .then(() => true)
      .catch(() => false);
    console.log(
      `${this.label} Site selected${reserveVisible ? ", Reserve button visible" : ", Reserve button not yet visible"} -- ready`
    );
  }

  /**
   * Phase 2: Click the Reserve button and handle the result.
   */
  async reserve(): Promise<BookingResult> {
    try {
      const reserveButton = this.page.locator("button#addToStay");
      await reserveButton.waitFor({ timeout: 60000 });
      await reserveButton.click();
      console.log(`${this.label} Clicked Reserve button`);

      // After clicking Reserve, either a "Cannot Reserve" dialog or
      // a Park Alerts acknowledgement dialog (#confirmButton) appears
      const cannotReserve = this.page.locator('h2:text("Cannot Reserve")');
      const confirmButton = this.page.locator("#confirmButton");

      const result = await Promise.race([
        cannotReserve.waitFor({ timeout: 15000 }).then(() => "cannot-reserve" as const),
        confirmButton.waitFor({ timeout: 15000 }).then(() => "confirm" as const),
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
        // Click the Park Alerts "Acknowledge" button
        await confirmButton.click();
        console.log(`${this.label} Acknowledged park alerts`);

        // Now on the Review Reservation Details page:
        // check the acknowledgement checkbox, then click confirm
        const ackCheckbox = this.page.locator("#acknowledgementCheckboxes input[type='checkbox']");
        if (await ackCheckbox.first().isVisible({ timeout: 5000 }).catch(() => false)) {
          const checkboxes = await ackCheckbox.all();
          for (const cb of checkboxes) {
            await cb.check();
          }
          console.log(`${this.label} Checked acknowledgement checkbox(es)`);
        }

        const confirmDetails = this.page.locator("#confirmReservationDetails");
        if (await confirmDetails.isVisible({ timeout: 5000 }).catch(() => false)) {
          await confirmDetails.click();
          console.log(`${this.label} ✅ Confirmed reservation details!`);
        } else {
          console.log(`${this.label} ✅ Reservation acknowledged, on review page`);
        }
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
