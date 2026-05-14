/**
 * Submits an image generation prompt to ChatGPT using saved browser profiles,
 * waits for DALL-E to generate the image, then downloads it to ./images/.
 *
 * Usage:
 *   npx ts-node scripts/generate-image.ts "a cute cat wearing sunglasses"
 *   npx ts-node scripts/generate-image.ts --profile=acc2 "a cute cat wearing sunglasses"
 *   npx ts-node scripts/generate-image.ts --profile=acc1,acc2 "a futuristic city"
 *   npx ts-node scripts/generate-image.ts --all "a futuristic city"
 */
import * as fs from "fs";
import { VALID_PROFILES, PROFILES_DIR, profileDir, type ProfileName } from "./lib/config";
import { launchProfile, closeContext } from "./lib/browser";
import { runChatGPTImageTask } from "./lib/chatgpt";

interface RunOptions {
  profiles: ProfileName[];
  prompt: string;
}

function getReadyProfiles(): ProfileName[] {
  return VALID_PROFILES.filter((p) => fs.existsSync(profileDir(p)));
}

function parseArgs(argv: string[]): RunOptions {
  const args = argv.slice(2);
  const profiles: ProfileName[] = [];
  const promptParts: string[] = [];
  let useAll = false;

  for (const arg of args) {
    if (arg === "--all") {
      useAll = true;
    } else if (arg.startsWith("--profile=")) {
      const names = arg.replace("--profile=", "").split(",");
      for (const name of names) {
        const trimmed = name.trim() as ProfileName;
        if (!VALID_PROFILES.includes(trimmed)) {
          console.error(
            `Invalid profile "${trimmed}". Valid: ${VALID_PROFILES.join(", ")}`
          );
          process.exit(1);
        }
        profiles.push(trimmed);
      }
    } else {
      promptParts.push(arg);
    }
  }

  const prompt = promptParts.join(" ").trim();

  if (!prompt) {
    console.error(
      'Usage: npx ts-node scripts/generate-image.ts [--profile=acc1] "your prompt"'
    );
    process.exit(1);
  }

  let resolvedProfiles: ProfileName[];

  if (useAll || profiles.length === 0) {
    resolvedProfiles = getReadyProfiles();
    if (resolvedProfiles.length === 0) {
      console.error(
        "No profiles are set up. Run: npx ts-node scripts/setup-profile.ts acc1"
      );
      process.exit(1);
    }
    if (useAll) {
      console.log(`Using all ready profiles: ${resolvedProfiles.join(", ")}`);
    } else {
      console.log(`Auto-detected ready profiles: ${resolvedProfiles.join(", ")}`);
    }
  } else {
    resolvedProfiles = profiles;
  }

  return { profiles: resolvedProfiles, prompt };
}

async function runForProfile(
  profileName: ProfileName,
  prompt: string
): Promise<{ profile: ProfileName; status: "success" | "failed"; path?: string; error?: string }> {
  const dir = profileDir(profileName);

  if (!fs.existsSync(dir)) {
    return {
      profile: profileName,
      status: "failed",
      error: `Profile "${profileName}" not set up. Run: npx ts-node scripts/setup-profile.ts ${profileName}`,
    };
  }

  console.log(`\n${"─".repeat(60)}`);
  console.log(`  Profile: ${profileName}`);
  console.log(`  Prompt:  "${prompt}"`);
  console.log("─".repeat(60));

  const context = await launchProfile(dir);
  try {
    let page = context.pages()[0];
    if (!page) page = await context.newPage();
    await page.bringToFront();

    const imagePath = await runChatGPTImageTask(page, prompt, profileName);
    return { profile: profileName, status: "success", path: imagePath };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`\n[${profileName}] FAILED: ${message}`);
    return { profile: profileName, status: "failed", error: message };
  } finally {
    await closeContext(context, profileName);
  }
}

async function main(): Promise<void> {
  const { profiles, prompt } = parseArgs(process.argv);

  console.log("=".repeat(60));
  console.log("  ChatGPT Image Generation (parallel)");
  console.log("=".repeat(60));
  console.log(`  Profiles : ${profiles.join(", ")}`);
  console.log(`  Prompt   : "${prompt.slice(0, 60)}${prompt.length > 60 ? "..." : ""}"`);
  console.log("=".repeat(60));

  // Run all profiles in parallel
  const results = await Promise.all(
    profiles.map((profile) => runForProfile(profile, prompt))
  );

  console.log(`\n${"=".repeat(60)}`);
  console.log("  RESULTS");
  console.log("=".repeat(60));

  let successCount = 0;
  for (const r of results) {
    const icon = r.status === "success" ? "✓" : "✗";
    console.log(`  ${icon}  ${r.profile} — ${r.status.toUpperCase()}`);
    if (r.path) console.log(`       Image saved → ${r.path}`);
    if (r.error) console.log(`       Error: ${r.error}`);
    if (r.status === "success") successCount++;
  }

  const failCount = results.length - successCount;
  console.log("=".repeat(60));
  console.log(`  ${successCount} succeeded, ${failCount} failed  (${results.length} total)`);
  console.log("=".repeat(60));
}

main().catch((err: unknown) => {
  console.error("\nFATAL:", err);
  process.exit(1);
});
