import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [{ ignores: [".next/**", ".local/**", "node_modules/**", "next-env.d.ts", "playwright-report/**", "test-results/**"] }, ...next, ...typescript,
  // useForm returns its ref beside plain values, which this rule reads as using the ref while rendering.
  { files: ["src/components/forms.tsx"], rules: { "react-hooks/refs": "off" } },
  // The root layout wraps every page, so this Pages Router warning does not apply.
  { files: ["src/app/layout.tsx"], rules: { "@next/next/no-page-custom-font": "off" } },
  // Playwright fixtures call a function named `use`, which is not a React hook.
  { files: ["tests/**"], rules: { "react-hooks/rules-of-hooks": "off" } },
];
export default config;
