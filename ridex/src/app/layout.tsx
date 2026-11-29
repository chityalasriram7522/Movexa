import type { Metadata } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import AppProviders from "@/redux/Provider";
import InitUser from "@/components/InitUser";
import GeoUpdater from "@/components/GeoUpdater";

export const metadata: Metadata = {
  title: "Movexa — Smart Vehicle Booking Platform",
  description:
    "Multi-partner smart vehicle booking platform for bikes, autos, cars, loading vans, and trucks with real-time tracking and live fare estimation.",
};

const themeInitScript = `
  try {
    var saved = localStorage.getItem("movexa-theme");
    if (saved === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    }
  } catch (e) {}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-[#d2d0ca] text-[#262b29] flex flex-col font-sans">
        <AppProviders>
          <InitUser />
          <GeoUpdater />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
