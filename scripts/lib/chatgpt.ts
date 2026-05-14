import { Page } from "playwright";
import { takeScreenshot, downloadGeneratedImage } from "./browser";

const CHATGPT_URL = "https://chatgpt.com/";
const IMAGE_GENERATION_TIMEOUT_MS = 120_000;

export async function navigateToChatGPT(
  page: Page,
  profileName: string
): Promise<void> {
  console.log(`[${profileName}] Navigating to ChatGPT...`);
  await page.bringToFront();
  await page.goto(CHATGPT_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForTimeout(3_000);

  try {
    await page
      .locator('button:has-text("Accept all"), button:has-text("Accept")')
      .first()
      .click({ timeout: 5_000 });
    console.log(`[${profileName}] Accepted cookies.`);
  } catch {}

  // Cloudflare check
  const cloudflare = page.locator("text=Verify you are human").first();
  if (await cloudflare.isVisible({ timeout: 3_000 }).catch(() => false)) {
    await takeScreenshot(page, `${profileName}_cloudflare_required`, profileName);
    throw new Error(
      `[${profileName}] Cloudflare verification required. Complete it manually in this profile, close Chrome, then run again.`
    );
  }

  // Login state check
  const loginIndicators = page.locator(
    [
      'button:has-text("Log in")',
      'a:has-text("Log in")',
      'text=Sign up for free',
      'text=Get responses tailored to you',
      'text=Log in to get answers',
    ].join(", ")
  );
  if (await loginIndicators.first().isVisible({ timeout: 5_000 }).catch(() => false)) {
    await takeScreenshot(page, `${profileName}_login_required`, profileName);
    throw new Error(
      `[${profileName}] Profile is not logged in. Run: npx ts-node scripts/setup-profile.ts ${profileName}`
    );
  }

  // Confirm chat input is present
  const input = page
    .locator(
      [
        "#prompt-textarea",
        'div[role="textbox"][contenteditable="true"]',
        'div[contenteditable="true"]',
      ].join(", ")
    )
    .first();

  try {
    await input.waitFor({ state: "visible", timeout: 60_000 });
    console.log(`[${profileName}] ChatGPT loaded and ready.`);
  } catch {
    await takeScreenshot(page, `${profileName}_input_not_found`, profileName);
    throw new Error(
      `[${profileName}] Chat input not found after 60s. Check screenshots for diagnosis.`
    );
  }
}

export async function startNewChat(
  page: Page,
  profileName: string
): Promise<void> {
  const newChatButton = page
    .locator(
      [
        'a[href="/"]',
        'button[aria-label="New chat"]',
        '[data-testid="create-new-chat-button"]',
        'nav a[href="/"]',
      ].join(", ")
    )
    .first();

  try {
    await newChatButton.click({ timeout: 5_000 });
    await page.waitForTimeout(1_500);
    console.log(`[${profileName}] Started new chat.`);
  } catch {
    console.log(`[${profileName}] "New chat" button not found — may already be on a fresh chat.`);
  }
}

export async function sendImagePrompt(
  page: Page,
  prompt: string,
  profileName: string
): Promise<void> {
  console.log(`[${profileName}] Typing prompt...`);
  await page.bringToFront();

  const inputBox = page
    .locator(
      [
        "#prompt-textarea",
        'div[role="textbox"][contenteditable="true"]',
        'div[contenteditable="true"]',
      ].join(", ")
    )
    .first();

  await inputBox.waitFor({ state: "visible", timeout: 30_000 });
  await inputBox.click();
  await inputBox.pressSequentially(prompt, { delay: 40 });
  await page.waitForTimeout(600);
  await page.keyboard.press("Enter");
  console.log(`[${profileName}] Prompt sent.`);
}

export async function waitForImageGeneration(
  page: Page,
  profileName: string
): Promise<void> {
  console.log(`[${profileName}] Waiting for generation to start...`);

  try {
    await page.waitForSelector(
      [
        'button[data-testid="stop-button"]',
        'button[aria-label="Stop generating"]',
        'button[aria-label="Stop streaming"]',
      ].join(", "),
      { state: "visible", timeout: 20_000 }
    );
    console.log(`[${profileName}] Generation started.`);
  } catch {
    console.log(`[${profileName}] Could not detect stop button — checking page state...`);
  }

  // Detect accidental guest mode
  const guestError = page.locator(
    [
      'text=You need to be logged in',
      'text=Once you\'re logged in',
      'text=Would you like help creating an account',
    ].join(", ")
  );
  if (await guestError.first().isVisible({ timeout: 5_000 }).catch(() => false)) {
    await takeScreenshot(page, `${profileName}_guest_after_prompt`, profileName);
    throw new Error(
      `[${profileName}] Prompt sent in guest mode. Re-run setup: npx ts-node scripts/setup-profile.ts ${profileName}`
    );
  }

  console.log(
    `[${profileName}] Waiting up to ${IMAGE_GENERATION_TIMEOUT_MS / 1000}s for image...`
  );

  try {
    await page.waitForSelector(
      [
        'button[data-testid="send-button"]',
        'button[aria-label="Send prompt"]',
        'button[aria-label="Send message"]',
      ].join(", "),
      { state: "visible", timeout: IMAGE_GENERATION_TIMEOUT_MS }
    );
  } catch {
    console.log(`[${profileName}] Send button did not return — continuing to image check...`);
  }

  const images = page.locator("img[src*='estuary/content']");

  try {
    await images.last().waitFor({ state: "visible", timeout: 60_000 });

    const count = await images.count();
    await images.nth(count - 1).scrollIntoViewIfNeeded();

    await page.waitForFunction(
      `() => {
        const imgs = Array.from(document.querySelectorAll("img[src*='estuary/content']"));
        const img = imgs[imgs.length - 1];
        return !!img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
      }`,
      { timeout: 30_000 }
    );

    await page.waitForTimeout(3_000);
    console.log(`[${profileName}] Image is visible and fully loaded.`);
  } catch {
    await takeScreenshot(page, `${profileName}_image_not_confirmed`, profileName);
    throw new Error(
      `[${profileName}] Could not confirm generated image. Check screenshots for diagnosis.`
    );
  }
}

export async function runChatGPTImageTask(
  page: Page,
  prompt: string,
  profileName: string
): Promise<string> {
  await navigateToChatGPT(page, profileName);
  await startNewChat(page, profileName);
  await sendImagePrompt(page, prompt, profileName);
  await waitForImageGeneration(page, profileName);
  const imagePath = await downloadGeneratedImage(page, profileName);
  console.log(`[${profileName}] Task complete.`);
  return imagePath;
}
