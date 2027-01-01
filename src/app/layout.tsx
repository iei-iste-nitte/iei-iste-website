
import type { Metadata } from "next";
import "./globals.css";
import BeyondTheScreen from "./components/BeyondTheScreen/BeyondTheScreen";

export const metadata: Metadata = {
  title: "IEI × ISTE NITTE | Engineering the Future",
  description:
    "The official digital platform of IEI × ISTE NITTE.",
};

// Runs before the page is drawn: is a Supabase session saved in this browser?
const authScript = `try{if(Object.keys(localStorage).some(function(k){return /^sb-.+-auth-token$/.test(k)}))document.documentElement.dataset.auth="in"}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: authScript }} />
        <BeyondTheScreen />
        <div className="site-content">
          {children}
        </div>
      </body>
    </html>
  );
}


