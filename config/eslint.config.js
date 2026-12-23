import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [".build/**", ".worktrees/**", "dist/**", "lan-kit/**", "release/**", ".lan-runtime/**", ".agents/**", "skills/**"],
  },
  {
    ...js.configs.recommended,
    files: ["**/*.{js,mjs,cjs}"],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: ["config/**/*.{ts,js}", "scripts/**/*.{js,mjs,cjs}", "server/**/*.{js,mjs,cjs}", "src/test/e2e/**/*.{js,mjs,cjs}", "src/test/scripts/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["public/sw.js"],
    languageOptions: { globals: globals.serviceworker },
  },
  {
    files: ["src/lib/{roles,roleActions,roleValidation,playerActions,gameRules,victory,nightScript,timerState,gameRuntime,effects,immunity}.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        paths: ["react", "react-dom"],
        patterns: [{
          group: ["@/components/**", "@/hooks/**", "@/integrations/**", "@/pages/**"],
          message: "Game rules must remain independent of UI and transport.",
        }],
      }],
    },
  },
);
