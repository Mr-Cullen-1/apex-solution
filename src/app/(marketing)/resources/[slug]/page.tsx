import { notFound, permanentRedirect } from "next/navigation";
import { resourcePath } from "@/content/resources/index";
import { findPublishedResource } from "@/content/resources/store";
export default async function LegacyResourcePage({ params }: { params: Promise<{ slug: string }> }) {
 const { slug } = await params;
 if (slug === "furnace-not-heating-common-problems") permanentRedirect("/blog/furnace-not-heating");
 const { article } = await findPublishedResource(slug);
 if (!article) notFound();
 permanentRedirect(resourcePath(article.slug));
}
