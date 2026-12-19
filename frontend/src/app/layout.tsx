import "@fontsource-variable/inter/index.css";
import "./globals.css";
import "./account.css";
import "./workspace.css";
import "./digest.css";
import type { ReactNode } from "react";

export const metadata = { title: "MediBridge | Personal health dashboard",
  description: "Review lab PDFs, check readings against printed ranges and compare reports over time. Explore a sample in English or Hindi.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
