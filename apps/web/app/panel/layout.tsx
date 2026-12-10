import type { Metadata } from "next";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel · Barbería Filo" },
  robots: { index: false, follow: false },
};

export default function LayoutPanel({ children }: LayoutProps<"/panel">) {
  return (
    <>
      {children}
      <Toaster position="top-center" richColors closeButton />
    </>
  );
}
