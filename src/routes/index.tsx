import { createFileRoute } from "@tanstack/react-router";

import Game from "@/game/Game";

const TITLE = "Aidex — 3D virtual do‘kon";
const DESCRIPTION =
  "Virtual do‘kon bo‘ylab yuring, rastalardan mahsulot tanlang va savatga soling.";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Game,
});
