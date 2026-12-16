import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { cache } from "react";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { RoleSetting } from "@/models/RoleSetting";

const ONE_DAY_SECONDS = 24 * 60 * 60;
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: THIRTY_DAYS_SECONDS,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        identifier: { label: "Email hoặc số điện thoại", type: "text" },
        password: { label: "Mật khẩu", type: "password" },
        remember: { label: "Ghi nhớ đăng nhập", type: "text" },
      },
      async authorize(credentials) {
        const identifier = credentials?.identifier?.trim();
        const password = credentials?.password;
        const remember = credentials?.remember === "true";

        if (!identifier || !password) {
          throw new Error("Vui lòng nhập đầy đủ tài khoản và mật khẩu.");
        }

        await connectDB();

        const normalizedIdentifier = identifier.toLowerCase();
        const user = await User.findOne({
          $or: [{ email: normalizedIdentifier }, { phone: identifier }],
        }).lean();

        if (!user) {
          throw new Error("Email/SĐT hoặc mật khẩu không chính xác.");
        }

        if (!user.isActive) {
          throw new Error("Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.");
        }

        const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
        if (!isPasswordValid) {
          throw new Error("Email/SĐT hoặc mật khẩu không chính xác.");
        }

        let permissions = Array.isArray(user.permissions) ? user.permissions : [];
        if (user.role === "moderator" || user.role === "staff") {
          const roleSetting = await RoleSetting.findOne({ role: user.role }).lean();
          if (roleSetting) {
            permissions = roleSetting.permissions ?? [];
          }
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email ?? "",
          role: user.role,
          roleLabel: user.roleLabel || (user.role === "admin" ? "Chủ xưởng" : "Nhân viên"),
          permissions,
          remember,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const nowSec = Math.floor(Date.now() / 1000);
        const ttl = user.remember ? THIRTY_DAYS_SECONDS : ONE_DAY_SECONDS;
        token.id = user.id;
        token.role = user.role;
        token.roleLabel = user.roleLabel;
        token.permissions = (user as { permissions?: string[] }).permissions ?? [];
        token.remember = user.remember;
        token.expiresAt = nowSec + ttl;
      }

      if (typeof token.expiresAt === "number" && Date.now() / 1000 > token.expiresAt) {
        return { ...token, expired: true };
      }

      return token;
    },
    async session({ session, token }) {
      if (token.expired) {
        return { ...session, user: undefined, expires: new Date(0).toISOString() };
      }

      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as "admin" | "staff" | "moderator") ?? "staff";
        session.user.roleLabel = (token.roleLabel as string) ?? "Nhân viên";
        (session.user as { permissions?: string[] }).permissions =
          (token.permissions as string[]) ?? [];
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export const getCurrentSession = cache(() => getServerSession(authOptions));