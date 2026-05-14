/**
 * First-time setup: opens a dedicated browser profile and waits for you
 * to manually log into ChatGPT. The session is persisted for future runs.
 *
 * Usage:
 *   npx ts-node scripts/setup-profile.ts          # sets up acc1
 *   npx ts-node scripts/setup-profile.ts acc2     # sets up acc2
 *   npx ts-node scripts/setup-profile.ts acc3     # sets up acc3
 */
import * as fs from "fs";
import * as readline from "readline";
import { chromium } from "playwright";
import {
  CHROME_PATH,
  VALID_PROFILES,
  profileDir,
  type ProfileName,
} from "./lib/config";

async function main(): Promise<void> {
  const profileName = (process.argv[2] || "acc1") as ProfileName;

  if (!VALID_PROFILES.includes(profileName as ProfileName)) {
    console.error(
      `Invalid profile "${profileName}". Valid options: ${VALID_PROFILES.join(", ")}`
    );
    process.exit(1);
  }

  const dir = profileDir(profileName);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`Created profile directory: ${dir}`);
  } else {
    console.log(`Profile directory already exists: ${dir}`);
    console.log("(Re-running setup will reuse the existing session.)");
  }

  console.log(`\nLaunching Chrome with profile "${profileName}"...`);
  console.log("─".repeat(60));
  console.log("  1. The browser will open and go to chatgpt.com");
  console.log("  2. Log in to your ChatGPT account");
  console.log("  3. Once logged in, return here and press Enter");
  console.log("─".repeat(60) + "\n");

  const context = await chromium.launchPersistentContext(dir, {
    executablePath: CHROME_PATH,
    headless: false,
    ignoreDefaultArgs: ["--enable-automation"],
    args: [
      "--start-maximized",
      "--disable-blink-features=AutomationControlled",
      "--disable-notifications",
    ],
    viewport: null,
  });

  await context.addInitScript(() => {
    Object.defineProperty((globalThis as any).navigator, "webdriver", {
      get: () => false,
    });
  });

  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto("https://chatgpt.com/", { waitUntil: "domcontentloaded" });

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  await new Promise<void>((resolve) => {
    rl.question(
      "Press Enter here once you are logged into ChatGPT in the browser...",
      () => {
        rl.close();
        resolve();
      }
    );
  });

  await context.close();

  console.log(`\nSession saved for profile "${profileName}".`);
  console.log(`Profile stored at: ${dir}`);
  console.log(`\nTo generate an image, use:`);
  console.log(`  /generate-image your prompt here`);
  console.log(`  /generate-image --profile=${profileName} your prompt here`);
}

main().catch((err: unknown) => {
  console.error("\nSetup failed:", err);
  process.exit(1);
});
