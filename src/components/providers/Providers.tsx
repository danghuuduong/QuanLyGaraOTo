"use client";

import type { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { App as AntdApp, ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import dayjs from "dayjs";
import "dayjs/locale/vi";

dayjs.locale("vi");

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <SessionProvider>
      <AntdRegistry>
        <ConfigProvider
          locale={viVN}
          theme={{
            token: {
              colorPrimary: "#F25C05",
              colorInfo: "#3B82F6",
              colorSuccess: "#15803D",
              colorError: "#B91C1C",
              colorBgLayout: "#F5F5F7",
              borderRadius: 8,
              fontFamily:
                "var(--font-inter), Inter, -apple-system, BlinkMacSystemFont, sans-serif",
            },
            components: {
              Button: {
                controlHeight: 38,
                borderRadius: 8,
                fontWeight: 500,
              },
              Input: {
                controlHeight: 40,
                borderRadius: 8,
              },
              InputNumber: {
                controlHeight: 40,
                borderRadius: 8,
              },
              Select: {
                controlHeight: 40,
                borderRadius: 8,
              },
              DatePicker: {
                controlHeight: 40,
                borderRadius: 8,
              },
            },
          }}
        >
          <AntdApp>{children}</AntdApp>
        </ConfigProvider>
      </AntdRegistry>
    </SessionProvider>
  );
}
