/**
 * Lists which profiles are set up (session directory exists) and which slots are free.
 *
 * Output lines (machine-readable, parsed by the skill):
 *   PROFILES_READY:acc1,acc2
 *   PROFILES_AVAILABLE:acc3,acc4,acc5
 *   NO_PROFILES_FOUND
 */
import * as fs from "fs";
import { VALID_PROFILES, profileDir } from "./lib/config";

function main(): void {
  const ready = VALID_PROFILES.filter((p) => fs.existsSync(profileDir(p)));
  const available = VALID_PROFILES.filter((p) => !fs.existsSync(profileDir(p)));

  if (ready.length === 0) {
    console.log("NO_PROFILES_FOUND");
  } else {
    console.log(`PROFILES_READY:${ready.join(",")}`);
  }

  if (available.length > 0) {
    console.log(`PROFILES_AVAILABLE:${available.join(",")}`);
  }
}

main();
