# OPR Booking Bot

Automates Ontario Parks campsite reservations at the exact moment they become available. Opens a browser, navigates to search results, and attempts to add your preferred sites to the cart in parallel. Leaves the browser open for you to log in and complete checkout.

## Setup

```bash
npm install
npx playwright install chromium
```

## Usage

```bash
npm start -- <config.json>
```

## Config file format

All configuration lives in the JSON file:

```json
{
  "loadAt": "6:58",
  "reserveAt": "7:00",
  "runImmediately": false,
  "slowMo": 0,
  "campgrounds": [
    {
      "name": "Killarney - George Lake",
      "url": "https://reservations.ontarioparks.ca/create-booking/results?resourceLocationId=...&startDate=2026-06-12&endDate=2026-06-14&...",
      "preferredSites": ["201", "202", "205", "210"]
    },
    {
      "name": "Algonquin - Canisbay",
      "url": "https://reservations.ontarioparks.ca/create-booking/results?resourceLocationId=...&startDate=2026-07-01&endDate=2026-07-03&...",
      "preferredSites": ["115", "120", "108"]
    }
  ]
}
```

| Field | Description |
|---|---|
| `loadAt` | Optional. Time to load pages and click on sites. Time-only (`"6:58"`) or datetime (`"2026-06-12T06:58"`) in ET. Default `"6:58"`. |
| `reserveAt` | Optional. Time to click the Reserve button. Time-only (`"7:00"`) or datetime (`"2026-06-12T07:00"`) in ET. Default `"7:00"`. |
| `runImmediately` | Optional. Skip waiting and book right away. Useful for testing. Default `false`. |
| `slowMo` | Optional. Playwright slow motion delay in ms. Default `0` (max speed). |
| `campgrounds[].name` | A label for the campground (used in log output). |
| `campgrounds[].url` | The full Ontario Parks search results URL. Go to [reservations.ontarioparks.ca](https://reservations.ontarioparks.ca), fill in your dates/party size/equipment, and copy the URL from the results page. |
| `campgrounds[].preferredSites` | List of site numbers to attempt. Each site gets its own browser tab and all are attempted in parallel. |

## How it works

1. Reads your config file and launches a visible Chromium browser.
2. Opens one tab per preferred site (across all campgrounds).
3. Waits until `loadAt` (default 6:58 AM ET), then all tabs navigate to their results page and select their assigned site.
4. Waits until `reserveAt` (default 7:00 AM ET), then all tabs click the Reserve button simultaneously.
5. Prints a summary of successes and failures.
6. Leaves the browser open so you can log in and complete checkout manually.
