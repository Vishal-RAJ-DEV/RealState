import type { Instrumentation } from "next";
import { reportError } from "./lib/monitoring";

export const onRequestError: Instrumentation.onRequestError = (error, _request, context) => {
  const digest = error && typeof error === "object" && "digest" in error ? error.digest : undefined;
  reportError("next." + context.routeType, 500, typeof digest === "string" ? digest : undefined);
};
