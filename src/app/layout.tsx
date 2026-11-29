import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-schibsted", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Rentfloor", template: "%s | Rentfloor" },
  description: "Rent, leases, tenants and repairs for your rental properties, in one place.",
};

export const viewport: Viewport = { themeColor: "#f4f5f2", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={schibsted.variable}>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <Toaster
          position="bottom-right"
          // Toasts sit above the phone/tablet tab bar (visible below 1024px); globals.css restores
          // the normal offset on desktop.
          offset={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
          mobileOffset={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
          style={{ "--normal-bg": "var(--surface)", "--normal-border": "var(--line)", "--normal-text": "var(--ink)", "--border-radius": "12px" } as React.CSSProperties}
          toastOptions={{
            style: { fontFamily: "var(--font-schibsted)" },
            classNames: {
              toast: "!shadow-[var(--shadow-float)]",
              title: "!text-sm !font-medium",
              success: "[&_[data-icon]]:text-moss",
              error: "[&_[data-icon]]:text-brick",
            },
          }}
        />
      </body>
    </html>
  );
}
