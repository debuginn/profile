import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const variant = process.argv[2] ?? "com";
const sources = {
  com: "site.json",
  cn: "site.cn.json",
};

if (!(variant in sources)) {
  throw new Error(`Unknown site variant: ${variant}. Expected com or cn.`);
}

const dataDir = resolve(root, "data");
const siteData = JSON.parse(
  await readFile(resolve(root, sources[variant]), "utf8"),
);
delete siteData.site.footerCredit.version;

const sections = siteData.sections ?? [];
siteData.sections = sections.filter((section) => {
  if (section.type !== "extension" && section.type !== "flybay") return true;
  const moduleName = section.module ?? section.extension ?? section.id;
  return siteData.extensions?.[moduleName]?.enabled !== false;
});

await mkdir(dataDir, { recursive: true });
await writeFile(
  resolve(dataDir, "site.json"),
  `${JSON.stringify(siteData, null, 2)}\n`,
);
console.log(`Prepared data/site.json for ${variant} without a visible theme version`);
