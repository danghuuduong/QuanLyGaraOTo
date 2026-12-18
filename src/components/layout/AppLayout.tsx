"use client";

import { Card, Drawer, Tooltip } from "antd";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { createContext, useContext, useState, type ReactNode } from "react";
import { AppHeader } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";

interface HeaderSearchContextValue {
  headerSearch: string;
  setHeaderSearch: (value: string) => void;
}

const HeaderSearchContext = createContext<HeaderSearchContextValue>({
  headerSearch: "",
  setHeaderSearch: () => { },
});

export function useHeaderSearch() {
  return useContext(HeaderSearchContext);
}

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [headerSearch, setHeaderSearch] = useState("");

  return (
    <HeaderSearchContext.Provider value={{ headerSearch, setHeaderSearch }}>
      <div className="flex min-h-screen">
        <aside
          className={`relative hidden shrink-0 border-r border-[#EAECEF] bg-white shadow-[4px_0_12px_rgba(0,0,0,0.06)] transition-[width] duration-200 lg:block ${sidebarCollapsed ? "w-[65px]" : "w-[200px]"
            }`}
        >
          <div className="sticky top-0 h-screen">
            <AppSidebar collapsed={sidebarCollapsed} />

            <Tooltip
              title={sidebarCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
              placement="right"
            >
              <button
                type="button"
                aria-label={sidebarCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                className="absolute -right-4 top-1/2 z-30 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-md transition-all hover:border-[#F25C05] hover:bg-[#FEEFE6] hover:text-[#F25C05]"
              >
                {sidebarCollapsed ? (
                  <RightOutlined className="text-[14px]" />
                ) : (
                  <LeftOutlined className="text-[14px]" />
                )}
              </button>
            </Tooltip>
          </div>
        </aside>

        <Drawer
          placement="left"
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          size="default"
          styles={{
            body: { padding: 0 },
            header: { display: "none" },
            wrapper: { width: 240 },
          }}
        >
          <AppSidebar onNavigate={() => setMobileMenuOpen(false)} />
        </Drawer>

        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            searchValue={headerSearch}
            onSearchChange={setHeaderSearch}
          />
          <main className="flex-1 p-2 lg:p-4">
            <Card className="shadow-lg">
              {children}
            </Card>
          </main>
        </div>
      </div>
    </HeaderSearchContext.Provider>
  );
}