import { readFile } from "node:fs/promises";
import type { BotConfig } from "./types.js";

export async function loadConfig(filePath: string): Promise<BotConfig> {
  const raw = await readFile(filePath, "utf-8");
  const config: BotConfig = JSON.parse(raw);

  if (!config.campgrounds || !Array.isArray(config.campgrounds)) {
    throw new Error("Config must have a 'campgrounds' array");
  }

  for (const cg of config.campgrounds) {
    if (!cg.name || typeof cg.name !== "string") {
      throw new Error("Each campground must have a 'name' string");
    }
    if (!cg.url || typeof cg.url !== "string") {
      throw new Error(`Campground "${cg.name}" must have a 'url' string`);
    }
    if (
      !cg.preferredSites ||
      !Array.isArray(cg.preferredSites) ||
      cg.preferredSites.length === 0
    ) {
      throw new Error(
        `Campground "${cg.name}" must have a non-empty 'preferredSites' array`
      );
    }
  }

  return config;
}
