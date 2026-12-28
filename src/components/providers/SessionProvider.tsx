"use client";

import { SessionProvider as NextAuthSessionProvider } from "next-auth/react";
import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

type SessionProviderProps = {
  children: ReactNode;
};

export function SessionProvider({ children }: SessionProviderProps) {
  return <NextAuthSessionProvider><MotionConfig reducedMotion="user">{children}</MotionConfig></NextAuthSessionProvider>;
}
