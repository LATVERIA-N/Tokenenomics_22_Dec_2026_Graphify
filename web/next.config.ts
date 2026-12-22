import type { NextConfig } from "next";

// GitHub Pages serves the site from /<repo-name>/, so the workflow sets PAGES_BASE_PATH.
// Locally it is empty and the app runs from /.
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export", // static HTML in web/out, which is what GitHub Pages can host
  basePath,
  trailingSlash: true, // /insights -> /insights/index.html
  images: { unoptimized: true },
};

export default nextConfig;
