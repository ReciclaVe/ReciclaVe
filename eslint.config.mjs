import sonarjs from "eslint-plugin-sonarjs";

export default [
  {
    ignores: [
      "node_modules/**",
      "data/**",
      "docs/pdf/**"
    ]
  },
  sonarjs.configs.recommended,
  {
    files: ["**/*.js", "**/*.jsx", "**/*.ts", "**/*.tsx", "**/*.mjs", "**/*.cjs"],
    rules: {
      "sonarjs/cognitive-complexity": ["warn", 10],
      "sonarjs/no-duplicate-string": ["warn", { threshold: 3 }]
    }
  },
  {
    files: ["**/*.test.js", "backend/seed.js"],
    rules: {
      "sonarjs/no-hardcoded-passwords": "off",
      "sonarjs/no-duplicate-string": "off"
    }
  }
];
