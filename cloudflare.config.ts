import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "murraycatch-ai",
		compatibilityDate: "2026-12-23",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint: "./worker/index.ts",
		assets: {
			notFoundHandling: "single-page-application",
		},
		env: { ASSETS: bindings.assets() },
	},
});
