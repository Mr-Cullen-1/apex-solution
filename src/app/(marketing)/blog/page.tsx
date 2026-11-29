import { ResourceListing } from "@/components/resources/resource-listing";
import { listPublishedResources } from "@/content/resources/store";
import { resourceListingMetadata } from "@/lib/resource-seo";

export const revalidate = 300;
export async function generateMetadata() {
  return resourceListingMetadata("Blog & Resources", "Practical appliance, heating and commercial equipment guides from Apex Home Services: troubleshooting checks, maintenance advice and when to call a pro.", "/blog", (await listPublishedResources()).length > 0);
}
export default async function BlogPage() { return <ResourceListing articles={await listPublishedResources()} />; }
