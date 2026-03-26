# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

A Playwright-based bot that automates Ontario Parks campsite reservations. It opens browser tabs (one per preferred site), navigates to search results, selects sites, and clicks Reserve at a precise time. The browser stays open for the user to log in and complete checkout.

## Commands

- `npm start -- <config.json>` — run the bot (requires `tsc` build first)
- `npm run build` — compile TypeScript (`tsc`, outputs to `dist/`)
- `npm run dev` — run with `tsx watch` for development (no build step needed)
- `npm run typecheck` — type-check without emitting
- `npx playwright install chromium` — install browser (first-time setup)

## Architecture

The bot runs in two timed phases, all times in ET (America/Toronto):

1. **Phase 1 (loadAt)**: All tabs navigate to their results page and click on their assigned campsite SVG element (`svg[data-resource="<siteNumber>"]`).
2. **Phase 2 (reserveAt)**: All tabs click the Reserve button (`button#addToStay`) simultaneously.

Key modules:

- **`src/index.ts`** — Entry point. Parses config, launches Chromium via Playwright, creates one `SiteBooking` per site across all campgrounds, orchestrates the two-phase flow.
- **`src/booking.ts`** — `SiteBooking` class. Each instance owns a Playwright `Page` and handles site selection (`loadAndSelect`) and reservation (`reserve`). After clicking Reserve, it races between a "Cannot Reserve" dialog and a confirm button.
- **`src/timing.ts`** — ET time parsing and waiting. `parseTargetTime` handles both time-only ("7:00") and datetime ("2026-06-12T07:00") formats. `waitUntilTargetTime` sleeps until 5s before target, then busy-waits for sub-ms precision.
- **`src/config.ts`** — Loads and validates the JSON config file.
- **`src/types.ts`** — Shared interfaces: `BotConfig`, `CampgroundConfig`, `BookingResult`.

## Config

Config is a JSON file passed as CLI arg. See `.sampleconfig/` for examples. Key fields: `loadAt`, `reserveAt`, `runImmediately` (skip waiting, useful for testing), `slowMo`, and `campgrounds[]` with `name`, `url`, `preferredSites`.

## Notes

- ESM project (`"type": "module"`). All local imports use `.js` extensions.
- Launches real Chrome (`channel: "chrome"`) in headed mode with DevTools open.
- No test framework is configured.
