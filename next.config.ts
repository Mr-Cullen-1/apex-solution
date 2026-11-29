import type { NextConfig } from "next";

// Review photos come from the project's own Supabase Storage host only. Derive
// it from SUPABASE_URL so the optimizer never fetches from an arbitrary
// *.supabase.co project. If the variable is missing or unparseable at build
// time, fall back to the previous wildcard rather than breaking review photos.
function supabaseImageHost() {
  try {
    const url = new URL(process.env.SUPABASE_URL ?? "");
    if (url.protocol === "https:" && url.hostname.endsWith(".supabase.co")) return url.hostname;
  } catch {
    // fall through
  }
  return "*.supabase.co";
}

const nextConfig: NextConfig = {
  // Basic response protections without changing rendering or script policy.
  // CSP needs a separate staging resource inventory before enforcement.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        // The site uses none of these browser capabilities; deny them so an
        // injected or third-party script cannot request them.
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
        // Staging and other Vercel previews must never be indexed, even if a custom
        // domain is attached to them. Production is unaffected.
        ...(process.env.VERCEL_ENV === "preview" ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
      ],
    }];
  },
  // Approved review photos (Phase 3) render from short-lived signed URLs
  // into the private `review-media` Supabase Storage bucket — never a
  // permanent public URL. Scoped to the storage-sign path specifically
  // (not the whole Supabase host) since that's the only kind of remote
  // image this project ever loads.
  images: {
    remotePatterns: [{ protocol: "https", hostname: supabaseImageHost(), pathname: "/storage/v1/object/sign/**" }],
  },
  // Plumbing and Indoor Air Quality are no longer marketed public services (client
  // request). Redirect old links instead of leaving them as bare 404s. Water Heater
  // Repair is the direct successor to the old Plumbing position; Indoor Air Quality
  // has no successor category, so it sends visitors to the main Services experience.
  // The removal is permanent, so these are permanent (308) redirects. Protocol and
  // www canonicalization is handled by the hosting platform, not by this file.
  async redirects() {
    return [
      { source: "/resources", destination: "/blog", permanent: true },
      { source: "/resources/furnace-not-heating-common-problems", destination: "/blog/furnace-not-heating", permanent: true },
      { source: "/resources/category/hvac-heating", destination: "/blog/category/heating", permanent: true },
      ...["water-heaters", "appliance-repair", "home-maintenance", "energy-efficiency"].map((category) => ({ source: `/resources/category/${category}`, destination: "/blog", permanent: true })),
      { source: "/services/plumbing", destination: "/services/water-heater-repair", permanent: true },
      { source: "/services/plumbing/:service", destination: "/services/water-heater-repair", permanent: true },
      { source: "/services/air-quality", destination: "/services", permanent: true },
    ];
  },
};

export default nextConfig;
