import * as path from "path";
import * as os from "os";

const SKILL_ROOT = path.join(__dirname, "..", "..");

export const PROFILES_DIR = path.join(SKILL_ROOT, "profiles");
export const IMAGES_DIR = path.join(process.cwd(), "images");
export const SCREENSHOTS_DIR = path.join(process.cwd(), "screenshots");

function defaultChromePath(): string {
  switch (process.platform) {
    case "win32":
      return "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
    case "darwin":
      return "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
    default:
      return "/usr/bin/google-chrome";
  }
}

export const CHROME_PATH = process.env.CHROME_PATH || defaultChromePath();

export const VALID_PROFILES = ["acc1", "acc2", "acc3", "acc4", "acc5"] as const;
export type ProfileName = (typeof VALID_PROFILES)[number];

export function profileDir(name: string): string {
  return path.join(PROFILES_DIR, name);
}
