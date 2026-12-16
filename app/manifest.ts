import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Meriverge",
    short_name: "Meriverge",
    description: "Capital, converged.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#07080C",
    theme_color: "#07080C",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
