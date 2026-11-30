import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import connectDB from "@/lib/db";
import User from "@/models/user.model";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role: "user" | "partner" | "admin";
    };
  }

  interface User {
    id?: string;
    role?: "user" | "partner" | "admin";
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Google({
      clientId:
        process.env.AUTH_GOOGLE_ID ||
        process.env.GOOGLE_CLIENT_ID ||
        process.env.GOOGLE_ID,
      clientSecret:
        process.env.AUTH_GOOGLE_SECRET ||
        process.env.GOOGLE_CLIENT_SECRET ||
        process.env.GOOGLE_SECRET,
    }),
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email and password are required");
        }

        await connectDB();
        const email = String(credentials.email).toLowerCase().trim();
        const password = String(credentials.password);

        const user = await User.findOne({ email });
        if (!user || !user.password) {
          throw new Error("Invalid email or password");
        }

        if (!user.isEmailVerified) {
          throw new Error("Please verify your email before logging in");
        }

        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) {
          throw new Error("Invalid email or password");
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 10 * 24 * 60 * 60, // 10 days
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "google") {
        try {
          const email = (
            user?.email ||
            (profile as { email?: string })?.email
          )?.toLowerCase().trim();

          console.log("[NextAuth] Google signIn attempt for:", email);

          if (!email) {
            console.warn("[NextAuth] Google signIn: No email in user or profile");
            return true;
          }

          await connectDB();

          let dbUser = await User.findOne({ email });
          if (!dbUser) {
            const userName =
              user.name ||
              (profile as { name?: string })?.name ||
              email.split("@")[0];

            dbUser = await User.create({
              name: userName,
              email,
              isEmailVerified: true,
              role: "user",
            });
            console.log("[NextAuth] Created new user in DB:", dbUser._id);
          } else if (!dbUser.isEmailVerified) {
            dbUser.isEmailVerified = true;
            await dbUser.save();
            console.log("[NextAuth] Marked user verified:", dbUser._id);
          }

          if (dbUser) {
            user.id = dbUser._id.toString();
            user.role = dbUser.role;
          }
        } catch (dbErr) {
          console.error("[NextAuth] Warning during Google signIn DB sync:", dbErr);
          // Crucial: do NOT throw or return false, which causes NextAuth "Access Denied" page
        }
      }
      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id || token.sub || "";
        token.role = user.role || "user";
      }

      if (trigger === "update" && session?.role) {
        token.role = session.role;
      }

      // Sync role from DB on sign-in or when missing
      if (token.email && (!token.id || !token.role)) {
        try {
          await connectDB();
          const dbUser = await User.findOne({ email: token.email }).select(
            "_id role"
          );
          if (dbUser) {
            token.id = dbUser._id.toString();
            token.role = dbUser.role;
          }
        } catch (err) {
          console.error("[NextAuth] Warning during JWT DB lookup:", err);
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id =
          (token.id as string) || (token.sub as string) || "";
        session.user.role =
          (token.role as "user" | "partner" | "admin") || "user";
      }
      return session;
    },
  },
  pages: {
    signIn: "/",
    error: "/",
  },
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: true,
});
