import eslint from "@eslint/js";
import react from "@eslint-react/eslint-plugin";
import vitest from "@vitest/eslint-plugin";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import reactHooks from "eslint-plugin-react-hooks";
import sonarjs from "eslint-plugin-sonarjs";
import testingLibrary from "eslint-plugin-testing-library";
import globals from "globals";
import typescript from "typescript-eslint";

const SOURCE_EXTENSIONS = [".ts", ".tsx"];

const noComments = {
  create: (context) => ({
    Program: () => {
      for (const comment of context.sourceCode.getAllComments()) {
        context.report({ loc: comment.loc, message: "Pas de commentaire : un nom doit suffire." });
      }
    },
  }),
};

export default typescript.config(
  { ignores: ["dist", "coverage", "src-tauri", "docs", "visual-results"] },
  eslint.configs.recommended,
  {
    plugins: { project: { rules: { "no-comments": noComments } } },
    linterOptions: { noInlineConfig: true },
    rules: {
      "project/no-comments": "error",
      "id-length": ["error", { min: 3, properties: "always", exceptions: ["id", "it", "vi", "_"] }],
      "no-irregular-whitespace": ["error", { skipStrings: true, skipTemplates: true }],
      eqeqeq: "error",
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      ...typescript.configs.strictTypeChecked,
      reactHooks.configs.flat.recommended,
      react.configs["strict-type-checked"],
      sonarjs.configs.recommended,
    ],
    plugins: { "import-x": importX },
    languageOptions: { globals: globals.browser, parserOptions: { projectService: true } },
    settings: {
      "import-x/extensions": SOURCE_EXTENSIONS,
      "import-x/parsers": { "@typescript-eslint/parser": SOURCE_EXTENSIONS },
      "import-x/resolver-next": [createNodeResolver({ extensions: SOURCE_EXTENSIONS })],
    },
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/only-throw-error": "off",
      "@typescript-eslint/prefer-promise-reject-errors": "off",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { considerDefaultExhaustiveForUnions: true },
      ],
      "import-x/no-cycle": "error",
      "import-x/no-self-import": "error",
      "max-depth": ["error", 3],
      "max-params": ["error", 4],
      "no-console": ["error", { allow: ["error"] }],
      "no-param-reassign": "error",
      complexity: ["error", 12],
      "sonarjs/no-alphabetical-sort": "off",
      "sonarjs/no-hardcoded-ip": "off",
      "sonarjs/no-redundant-optional": "off",
      "sonarjs/prefer-read-only-props": "off",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["src/**/*.test.{ts,tsx}"],
    extends: [vitest.configs.recommended, testingLibrary.configs["flat/react"]],
    rules: {
      "testing-library/no-manual-cleanup": "off",
      "testing-library/no-node-access": "off",
      "testing-library/render-result-naming-convention": "off",
    },
  },
  {
    files: ["src/i18n/language.tsx"],
    rules: {
      "id-length": ["error", { min: 2 }],
    },
  },
  {
    files: ["scripts/**/*.js"],
    languageOptions: { globals: globals.node },
  },
);
