import type { Metadata } from "next";
import { Fira_Code, Geist } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { WalletProvider } from "@/lib/wallet";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const firaCode = Fira_Code({
  variable: "--font-fira-code",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Gradients — on-chain NFT marketplace",
  description:
    "Mint, buy, sell, update and cancel listings for fully on-chain generative gradient NFTs.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${firaCode.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <WalletProvider>
          <Header />
          <main className="flex flex-1 flex-col bg-background">{children}</main>
          <footer className="border-t border-line py-6">
            <p className="label-caps mx-auto max-w-5xl px-4 text-muted sm:px-6">
              Fully on-chain art · Hardhat local network · chain 31337
            </p>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
