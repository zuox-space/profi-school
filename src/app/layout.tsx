import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { Suspense } from "react";
import { FlashToasts } from "@/components/FlashToasts";
import Script from "next/script";
import "./globals.css";
import { PwaRegister } from "@/components/Pwa";
import { MaxBootstrap } from "@/components/MaxBootstrap";

const MAX_BRIDGE = "https://st.max.ru/js/max-web-app.js";

export const metadata: Metadata = {
  title: {
    default: "Школьные дела — школа № 1298",
    template: "%s · Школьные дела",
  },
  description:
    "Школьный обменник добрых дел на токены: учёт, подтверждение куратором и обмен на награды. ГБОУ Школа № 1298.",
  applicationName: "Школьные дела",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Школьные дела",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-64.png", sizes: "64x64", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#003D58",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        {children}
          <Suspense fallback={null}>
            <FlashToasts />
          </Suspense>
          <Toaster position="top-right" richColors closeButton duration={4500} />
        {/*
          В dev service worker кэширует чанки Next по постоянным адресам и после правок
          отдаёт старый код — это и даёт «ошибки рендера». Скрипт выполняется до React
          и снимает SW вместе с кэшами, даже если гидрация уже сломалась.
        */}
        {process.env.NODE_ENV !== "production" && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{if('serviceWorker' in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister()})}).catch(function(){})}if(window.caches){caches.keys().then(function(ks){ks.forEach(function(k){if(k.indexOf('kp-')===0)caches.delete(k)})}).catch(function(){})}}catch(e){}})();`,
            }}
          />
        )}
        <PwaRegister />
        {/* MAX Bridge: даёт window.WebApp внутри мини-приложения MAX */}
        <Script src={MAX_BRIDGE} strategy="afterInteractive" />
        <MaxBootstrap />
      </body>
    </html>
  );
}
