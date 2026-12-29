import { allow } from "./limits";
import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { db } from "./prisma";
import { emailSchema, loginSchema } from "./account";
import { findAccount, googleAccount, publicProfile } from "./account-store";

export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    ...(googleEnabled ? [GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    })] : []),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        if (!await allow("login", parsed.data.email, 10)) return null;
        const account = await findAccount(parsed.data.email);
        if (!account) return null;
        const user = await db.user.findUnique({
          where: { id: account.id }, select: { ...publicProfile, password: true, sessionVersion: true },
        });
        if (!user?.password || !await bcrypt.compare(parsed.data.password, user.password)) return null;
        const { password, ...profile } = user;
        return { ...profile, phone: profile.phone ?? undefined };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return account?.provider === "credentials";
      const email = emailSchema.toLowerCase().safeParse(user.email);
      if (!email.success || profile?.email_verified !== true || !account.providerAccountId) return false;
      const id = await googleAccount(account.providerAccountId, email.data, user.name, user.image);
      if (!id) return false;
      user.id = id;
      return true;
    },
    async jwt({ token, user, account }) {
      // Re-read server-owned fields on every session check, including client update().
      const id = user?.id ?? token.id;
      if (!id || typeof id !== "string") return null;
      const profile = await db.user.findUnique({
        where: { id },
        select: { ...publicProfile, role: true, sessionVersion: true, emailVerified: true, password: true },
      });
      if (!profile) return null;
      const version = user ? user.sessionVersion ?? profile.sessionVersion : token.sessionVersion ?? 0;
      if (version !== profile.sessionVersion) return null;
      return {
        ...token,
        role: profile.role,
        googleSession: account ? account.provider === "google" : token.googleSession === true,
        sessionVersion: version, verified: !!profile.emailVerified, hasPassword: !!profile.password,
        id, sub: id, name: profile.name, email: profile.email,
        phone: profile.phone ?? undefined, picture: profile.image,
      };
    },
    async session({ session, token }) {
      session.user.role = token.role ?? "USER";
      session.user.googleSession = token.googleSession === true;
      session.user.verified = !!token.verified;
      session.user.hasPassword = !!token.hasPassword;
      session.user.id = token.id;
      session.user.phone = token.phone;
      return session;
    },
  },
});
