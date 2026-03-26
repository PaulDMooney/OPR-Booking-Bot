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
  /** Time to load pages and click on sites. Time-only ("6:58" or "6:58:30") or datetime ("2026-06-12T06:58") in ET. Default "6:58". */
  loadAt?: string;
  /** Time to click the Reserve button. Time-only ("7:00" or "6:59:55") or datetime ("2026-06-12T07:00") in ET. Default "7:00". */
  reserveAt?: string;
  /** Open Chrome DevTools automatically in each tab. Default false. */
  devtools?: boolean;
  campgrounds: CampgroundConfig[];
}

export interface BookingResult {
  campground: string;
  site: string;
  success: boolean;
  error?: string;
}
