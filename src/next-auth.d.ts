import type { UserRole } from "@prisma/client";
import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      role: UserRole;
      id: string;
      name: string;
      email: string;
      phone?: string;
      googleSession: boolean;
      verified: boolean;
      hasPassword: boolean;
      image?: string;
    };
  }
  interface User {
    phone?: string;
    sessionVersion?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: UserRole;
    googleSession?: boolean;
    verified?: boolean;
    hasPassword?: boolean;
    id: string;
    phone?: string;
    sessionVersion?: number;
  }
}
