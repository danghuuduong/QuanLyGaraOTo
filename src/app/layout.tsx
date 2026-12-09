import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers/Providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Quản lý xe | Hệ thống quản lý xưởng xe",
  description: "Quản lý xe, kho vật tư, khách hàng và lịch sử sửa chữa xưởng xe.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-[#F5F5F7] text-gray-900 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
