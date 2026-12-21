// Copy the backend knowledge base into the app bundle (build-time copy, see MOBILE_APP_PLAN.md 4.2).
import { copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, "../../backend/app/data/knowledge.json");
const dst = resolve(here, "../assets/knowledge.json");
copyFileSync(src, dst);
console.log(`copied ${src} -> ${dst}`);
