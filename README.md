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
  "at": "7:00",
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
| `at` | Optional. Target time to start booking. Time-only (`"7:00"`) waits for the next occurrence in ET. Datetime (`"2026-06-12T07:00"`) targets that exact moment in ET. Default `"7:00"`. |
| `runImmediately` | Optional. Skip waiting and book right away. Useful for testing. Default `false`. |
| `slowMo` | Optional. Playwright slow motion delay in ms. Default `0` (max speed). |
| `campgrounds[].name` | A label for the campground (used in log output). |
| `campgrounds[].url` | The full Ontario Parks search results URL. Go to [reservations.ontarioparks.ca](https://reservations.ontarioparks.ca), fill in your dates/party size/equipment, and copy the URL from the results page. |
| `campgrounds[].preferredSites` | List of site numbers to attempt. Each site gets its own browser tab and all are attempted in parallel. |

## How it works

1. Reads your config file and launches a visible Chromium browser.
2. Opens one tab per preferred site (across all campgrounds).
3. Waits until the target time (default 7:00 AM ET).
4. All tabs simultaneously navigate to their search results URL and attempt to add their assigned site to the cart.
5. Prints a summary of successes and failures.
6. Leaves the browser open so you can log in and complete checkout manually.
