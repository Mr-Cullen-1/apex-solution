import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/public/legal-document";
import { privacyPolicy } from "@/content/legal";
import { company } from "@/content/company";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: privacyPolicy.description,
  alternates: { canonical: "/privacy-policy" },
  openGraph: { title: `Privacy Policy | ${company.name}`, description: privacyPolicy.description, url: "/privacy-policy" },
  robots: { index: true, follow: true },
};

export default function PrivacyPolicyPage() {
  return <LegalDocumentView document={privacyPolicy} other={{ label: "Terms of Service", href: "/terms" }} />;
}
