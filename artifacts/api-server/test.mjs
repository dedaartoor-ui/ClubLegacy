import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
mkdirSync("generated-artifacts", { recursive: true });
await build({
  entryPoints: ["tests/core.test.ts"],
  outfile: "generated-artifacts/core.test.cjs",
  bundle: true, platform: "node", format: "cjs", external: ["pg-native"],
  // Bundle workspace and npm imports so pnpm's package-local resolution is preserved.
  plugins: [{
    name: "workspace-source",
    setup(b) {
      b.onResolve({ filter: /^@workspace\/db$/ }, () => ({ path: new URL("../../lib/db/src/index.ts", import.meta.url).pathname }));
      b.onResolve({ filter: /^@workspace\/api-zod$/ }, () => ({ path: new URL("../../lib/api-zod/src/index.ts", import.meta.url).pathname }));
    },
  }],
});
// Run from the API package so external npm modules resolve using its dependencies.
const result = spawnSync(process.execPath, ["--test", "generated-artifacts/core.test.cjs"], { stdio: "inherit" });
process.exit(result.status ?? 1);
