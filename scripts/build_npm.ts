// Builds the npm package into ./npm from the same source JSR gets.
import { build, emptyDir } from "@deno/dnt";

const { version } = JSON.parse(await Deno.readTextFile("deno.json"));

await emptyDir("./npm");
await build({
  entryPoints: ["./mod.ts"],
  outDir: "./npm",
  // fetch and crypto are built into Node 20, so nothing is shimmed.
  shims: {},
  test: false,
  compilerOptions: { lib: ["ES2022", "DOM"] },
  package: {
    name: "@rpgmeet/sdk",
    version,
    description: "The RPG Meet API for TypeScript and JavaScript: one typed method per action at a table.",
    license: "MIT",
    homepage: "https://rpgmeet.app/integrations/api",
    repository: { type: "git", url: "git+https://github.com/marcomow/rpg-meet-sdk.git" },
    keywords: ["rpgmeet", "rpg", "ttrpg", "dice", "sdk"],
    engines: { node: ">=20" },
    publishConfig: { access: "public" },
  },
  postBuild() {
    Deno.copyFileSync("LICENSE", "npm/LICENSE");
    Deno.copyFileSync("README.md", "npm/README.md");
  },
});
