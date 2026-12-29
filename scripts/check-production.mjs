import nextEnv from "@next/env";
import { verifyProduction } from "./production-config.mjs";

try {
  nextEnv.loadEnvConfig(process.cwd(), false);
  verifyProduction(process.env);
  console.log("Production configuration checks passed.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
