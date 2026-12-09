import { NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";

const source = "https://www.gazzettaufficiale.it";
const parser = new XMLParser({ processEntities: false, parseTagValue: false, isArray: (name) => name === "item" });
type Feed = { rss?: { channel?: { item?: { title?: string; link?: string; pubDate?: string; "content:encoded"?: string }[] } } };

export async function GET() {
  try {
    const response = await fetch(source + "/rss/SG", { next: { revalidate: 1800 }, redirect: "error", signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error();
    const text = await response.text();
    if (text.length > 200_000 || /<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error();
    const feed = parser.parse(text) as Feed;
    const items = (feed.rss?.channel?.item ?? []).slice(0, 25).flatMap((record) => {
      if (typeof record.title !== "string" || typeof record.link !== "string" || typeof record.pubDate !== "string") return [];
      const date = new Date(record.pubDate);
      let url: URL;
      try { url = new URL(record.link); } catch { return []; }
      if (!Number.isFinite(date.getTime()) || !["http:", "https:"].includes(url.protocol) || url.hostname !== "www.gazzettaufficiale.it" || !url.pathname.startsWith("/eli/id/")) return [];
      const description = record["content:encoded"];
      return [{ title: record.title, date: date.toISOString(), link: source + url.pathname, description: typeof description === "string" ? description.replace(/\s+/g, " ").slice(0, 450) : "" }];
    });
    return NextResponse.json({ items }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
  } catch {
    return NextResponse.json({ error: "Il bollettino della Gazzetta Ufficiale non è raggiungibile." }, { status: 503 });
  }
}
