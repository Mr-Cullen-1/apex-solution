import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServiceCategoryPage } from "@/components/services/service-category-page";
import { getServiceCategory, primaryServices } from "@/content/services";
import { sharedOpenGraph } from "@/content/social-meta";
import { guidesForService, listPublishedResources } from "@/content/resources/store";

export const dynamicParams = false;
export const revalidate = 300;
type CategoryPageProps = { params: Promise<{ category: string }> };

export function generateStaticParams() {
  return primaryServices.map((category) => ({ category: category.slug }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category: slug } = await params;
  const category = getServiceCategory(slug);
  if (!category) return {};
  return { title: category.seo.title, description: category.seo.description, alternates: { canonical: category.href }, openGraph: { ...sharedOpenGraph, title: category.seo.title, description: category.seo.description, url: category.href }, robots: { index: true, follow: true } };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { category: slug } = await params;
  const category = getServiceCategory(slug);
  if (!category) notFound();
  const guides = guidesForService([category.href, ...category.children.map((service) => service.href)], await listPublishedResources());
  return <ServiceCategoryPage category={category} guides={guides} />;
}
