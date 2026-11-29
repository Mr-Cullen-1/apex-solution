import { notFound } from "next/navigation";
import { findPublishedResource, listPublishedResources, relatedPublished } from "@/content/resources/store";
import { ResourceArticle } from "@/components/resources/resource-article";
import { resourceMetadata } from "@/lib/resource-seo";

type Props = { params: Promise<{ slug: string }> };
// Built-in and admin-published articles are prerendered; a newly published slug is
// rendered on first request and cached. The admin also revalidates on every save.
export const dynamicParams = true;
export const revalidate = 300;
export async function generateStaticParams() { return (await listPublishedResources()).map((article) => ({ slug: article.slug })); }
export async function generateMetadata({ params }: Props) {
  const { article } = await findPublishedResource((await params).slug);
  if (!article) notFound();
  return resourceMetadata(article);
}
export default async function BlogArticlePage({ params }: Props) {
  const { article, all } = await findPublishedResource((await params).slug);
  if (!article) notFound();
  return <ResourceArticle article={article} related={relatedPublished(article, all)} />;
}
