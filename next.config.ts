import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "picsum.photos", port: "", pathname: "/**" }],
  },
  // Include the Markdown and media in the deployed server functions.
  outputFileTracingIncludes: {
    "/": ["./content/blog/**/*"],
    "/blog/**": ["./content/blog/**/*"],
  },
  async redirects() {
    return [
      { source: "/uploads/wank-2026/:file(moon-over-wank\\.webp|mountain-view\\.webp)", destination: "/blog/a-winter-hike-to-the-wank-summit/media/images/:file", permanent: true },
      { source: "/ddpm-gmcv25.pdf", destination: "/blog/denoising-diffusion-probabilistic-models/media/attachments/ddpm-gmcv25.pdf", permanent: true },
      { source: "/llm-inference-energy-impact.pdf", destination: "/blog/throttle-em-ai-systems-seminar-presentation/media/attachments/llm-inference-energy-impact.pdf", permanent: true },
    ];
  },
};

export default nextConfig;
