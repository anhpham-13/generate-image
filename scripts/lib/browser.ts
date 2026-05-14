import { chromium, BrowserContext, Page } from "playwright";
import * as path from "path";
import * as fs from "fs";
import { CHROME_PATH, IMAGES_DIR, SCREENSHOTS_DIR } from "./config";

export async function launchProfile(
  profilePath: string,
  headless = false
): Promise<BrowserContext> {
  const context = await chromium.launchPersistentContext(profilePath, {
    executablePath: CHROME_PATH,
    headless,
    ignoreDefaultArgs: ["--enable-automation"],
    args: [
      "--start-maximized",
      "--disable-blink-features=AutomationControlled",
      "--disable-notifications",
      "--disable-save-password-bubble",
    ],
    viewport: null,
  });

  await context.addInitScript(() => {
    Object.defineProperty((globalThis as any).navigator, "webdriver", {
      get: () => false,
    });
  });

  return context;
}

export async function takeScreenshot(
  page: Page,
  label: string,
  subfolder?: string
): Promise<string> {
  const dir = subfolder
    ? path.join(SCREENSHOTS_DIR, subfolder)
    : SCREENSHOTS_DIR;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `${label}_${timestamp}.png`;
  const filepath = path.join(dir, filename);

  try {
    await page.waitForLoadState("domcontentloaded", { timeout: 10_000 });
  } catch {}
  await page.waitForTimeout(2_000);
  await page.screenshot({ path: filepath, fullPage: true, animations: "disabled" });

  console.log(`Screenshot saved → ${filepath}`);
  return filepath;
}

export async function downloadGeneratedImage(
  page: Page,
  profileName: string
): Promise<string> {
  if (!fs.existsSync(IMAGES_DIR)) fs.mkdirSync(IMAGES_DIR, { recursive: true });

  const imageUrl = await page.evaluate(() => {
    const imgs = Array.from(
      document.querySelectorAll("img[src*='estuary/content']")
    ) as HTMLImageElement[];
    return imgs[imgs.length - 1]?.src ?? null;
  });

  if (!imageUrl) {
    throw new Error(`[${profileName}] No generated image found on page.`);
  }

  // Use browser-native fetch inside the page so chunked CDN responses
  // stream through the browser's own network stack instead of Playwright's
  // apiRequestContext, which times out on slow chunked transfers.
  const base64 = await page.evaluate(async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }, imageUrl);

  const buffer = Buffer.from(base64, "base64");
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `${profileName}_${timestamp}.png`;
  const filepath = path.join(IMAGES_DIR, filename);

  fs.writeFileSync(filepath, buffer);
  console.log(`[${profileName}] Image saved → ${filepath}`);
  return filepath;
}

export async function closeContext(
  context: BrowserContext,
  label: string
): Promise<void> {
  try {
    await context.close();
  } catch {
    console.warn(`[${label}] Browser may have already closed.`);
  }
}
