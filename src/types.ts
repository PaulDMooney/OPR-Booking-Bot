export interface CampgroundConfig {
  name: string;
  url: string;
  preferredSites: string[];
}

export interface BotConfig {
  /** Playwright slow motion delay in ms. Default 0. */
  slowMo?: number;
  /** Run immediately without waiting. Default false. */
  runImmediately?: boolean;
  /** Target time to start booking. Time-only ("7:00") means next occurrence in ET. Datetime ("2026-06-12T07:00") is interpreted as ET. Default "7:00". */
  at?: string;
  campgrounds: CampgroundConfig[];
}

export interface BookingResult {
  campground: string;
  site: string;
  success: boolean;
  error?: string;
}
