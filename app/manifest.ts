import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "CONTABILITÀ AI", short_name: "Contabilità AI",
    description: "Spazio di lavoro per contabilità e amministrazione.",
    lang: "it", start_url: "/", scope: "/", display: "standalone",
    background_color: "#f6f7f2", theme_color: "#163e34",
    icons: [192, 512].flatMap((size) => [
      { src: "/icon-" + size + ".png", sizes: size + "x" + size, type: "image/png", purpose: "any" },
      { src: "/mask-" + size + ".png", sizes: size + "x" + size, type: "image/png", purpose: "maskable" },
    ]),
  };
}
