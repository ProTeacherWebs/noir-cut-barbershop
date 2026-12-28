import Script from "next/script";
import type { ReactNode } from "react";

export default function TelegramMiniAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#080808] text-[#f4f1ea]">
      <Script
        src="https://telegram.org/js/telegram-web-app.js"
        strategy="afterInteractive"
      />
      {children}
    </div>
  );
}
