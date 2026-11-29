import { notFound } from "next/navigation";
import { getResourceCategory, resourceCategories, resourceCategoryPath } from "@/content/resources/categories";
import { listPublishedResources } from "@/content/resources/store";
import { ResourceListing } from "@/components/resources/resource-listing";
import { resourceListingMetadata } from "@/lib/resource-seo";

type Props = { params: Promise<{ category: string }> };
export const dynamicParams = true;
export const revalidate = 300;
export async function generateStaticParams() {
  const published = await listPublishedResources();
  return resourceCategories.filter((category) => published.some((article) => article.category === category.id)).map(({ id }) => ({ category: id }));
}
export async function generateMetadata({ params }: Props) {
  const category = getResourceCategory((await params).category);
  if (!category) notFound();
  const published = await listPublishedResources();
  return resourceListingMetadata(`${category.name} Guides & Advice`, category.description, resourceCategoryPath(category.id), published.some((article) => article.category === category.id));
}
export default async function BlogCategoryPage({ params }: Props) {
  const category = getResourceCategory((await params).category);
  if (!category) notFound();
  const published = await listPublishedResources();
  const articles = published.filter((article) => article.category === category.id);
  if (!articles.length) notFound();
  return <ResourceListing articles={articles} category={category} allArticles={published} />;
}
