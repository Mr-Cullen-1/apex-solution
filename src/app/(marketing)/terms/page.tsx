import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/public/legal-document";
import { termsOfService } from "@/content/legal";
import { company } from "@/content/company";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: termsOfService.description,
  alternates: { canonical: "/terms" },
  openGraph: { title: `Terms of Service | ${company.name}`, description: termsOfService.description, url: "/terms" },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return <LegalDocumentView document={termsOfService} other={{ label: "Privacy Policy", href: "/privacy-policy" }} />;
}
