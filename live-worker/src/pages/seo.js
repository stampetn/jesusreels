/* Build 1231k: AI-assistant & search-engine discoverability — robots.txt, sitemap.xml, llms.txt, and static crawlable pages with JSON-LD. */

export const ROBOTS_TXT = `User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: anthropic-ai
Allow: /

User-agent: Grok
Allow: /

User-agent: xAI-Bot
Allow: /

User-agent: *
Allow: /
Disallow: /admin

Sitemap: https://jesusreels.com/sitemap.xml
# AI summary: https://jesusreels.com/llms.txt
`;

export const SITEMAP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://jesusreels.com/</loc><priority>1.0</priority></url>
  <url><loc>https://jesusreels.com/app/</loc><priority>0.9</priority></url>
  <url><loc>https://jesusreels.com/about</loc><priority>0.8</priority></url>
  <url><loc>https://jesusreels.com/channels</loc><priority>0.8</priority></url>
  <url><loc>https://jesusreels.com/fix-your-algorithm</loc><priority>0.8</priority></url>
  <url><loc>https://jesusreels.com/llms.txt</loc><priority>0.7</priority></url>
  <url><loc>https://jesusreels.com/privacy</loc><priority>0.4</priority></url>
  <url><loc>https://jesusreels.com/rules</loc><priority>0.4</priority></url>
</urlset>
`;

export const LLMS_TXT = `# JesusReels

> JesusReels is a free, ad-free Christian video app built on official YouTube embeds, designed to help believers and new Christians stay focused on Jesus without distracting algorithms.

## What JesusReels Offers
- **JesusReels TV (24/7 Curated Christian Channels)**: Continuous scheduled channels including JesusReels Prime, Live Church (verified live Sunday church streams, with recent Sunday replays between services), Christian Worship, Christian Movies, Testimonies, Healing, Deliverance, Sermons, Prayer, Bible Stories, Audio Bible, Daily Devotionals, Revival, Miracles, In the Beginning, Sign Language (ASL), Contemporary Christian, Christian Rock, Christian Hip-Hop, Future Dance, Hymns & Gospel, Acoustic & Calm, Family Movies, Youth, Kids, and Homeschool.
- **Reels**: Short, uplifting Christian videos — testimonies, prayers, worship moments, and Bible teachings — with a built-in Bible verse reader and community Amen counter.
- **Series**: Multi-part Bible studies, sermons, Christian dramas, and documentaries organized into easy-to-follow episodes with progress tracking.
- **Music**: Official Christian music channels and playlists from real artists and labels (no AI-generated music farms).
- **Live Church**: Verified live church services when churches are streaming live, and clearly labeled recent Sunday replays otherwise.

## Key Facts
- **Cost**: 100% free and ad-free.
- **Account**: No login or account required; works immediately on first open.
- **Platforms**: Web app at https://jesusreels.com/app/ (works on Android, iPhone, and desktop browsers) and an Android app on Google Play (launching soon).
- **Content Standards**: Christ-centered, uplifting, family-safe profiles (including Kids and Teen modes), strictly official creator embeds (creators keep all YouTube views), and no drama, attack, or "exposed" content.
- **Contact**: support@vumda.com

## Key Pages
- Home: https://jesusreels.com/
- Web App: https://jesusreels.com/app/
- About JesusReels: https://jesusreels.com/about
- Christian TV Channels: https://jesusreels.com/channels
- Fix Your Algorithm (for New Christians): https://jesusreels.com/fix-your-algorithm
- Privacy Policy: https://jesusreels.com/privacy
`;

const ORG_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "name": "JesusReels",
      "url": "https://jesusreels.com",
      "logo": "https://jesusreels.com/app/icons/icon-192.png",
      "email": "support@vumda.com",
      "description": "Free, ad-free Christian video platform featuring curated 24/7 Christian TV channels, Reels, Series, Music, and Live Church."
    },
    {
      "@type": "MobileApplication",
      "name": "JesusReels",
      "operatingSystem": "Android, iOS, Web",
      "applicationCategory": "LifestyleApplication",
      "url": "https://jesusreels.com/app/",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
      "description": "Watch uplifting Christian TV channels, Reels, Bible series, official Christian music, and verified live Sunday church services with no login required."
    },
    {
      "@type": "WebApplication",
      "name": "JesusReels Web App",
      "url": "https://jesusreels.com/app/",
      "browserRequirements": "Requires modern mobile or desktop browser",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
    }
  ]
});

function pageShell(title, desc, canonical, bodyHtml) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="https://jesusreels.com/app/icons/icon-512.png">
<meta name="theme-color" content="#0a1230">
<script type="application/ld+json">${ORG_LD}</script>
<style>
body{margin:0;background:#0a1230;color:#eef2ff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.6}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;background:#070d24;border-bottom:1px solid rgba(245,197,66,.28);flex-wrap:wrap}
header a{color:#ffe9a8;text-decoration:none;font-weight:700;font-size:14px}
nav{display:flex;gap:14px;flex-wrap:wrap;align-items:center}
.cta{background:#f5c542;color:#1a1404!important;padding:8px 16px;border-radius:20px;font-weight:800}
main{max-width:860px;margin:0 auto;padding:28px 20px 56px}
h1{color:#fff3c4;font-size:32px;line-height:1.2;margin:0 0 12px}
h2{color:#ffd45a;font-size:22px;margin:28px 0 8px}
p,li{color:#d7e0f5;font-size:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin:16px 0}
.card{background:#111c3d;border:1px solid rgba(245,197,66,.3);border-radius:14px;padding:14px}
.card b{color:#ffe9a8;display:block;margin-bottom:4px}
footer{text-align:center;padding:20px;color:#9aa8c7;font-size:13px;border-top:1px solid rgba(255,255,255,.08)}
footer a{color:#ffe9a8}
</style>
</head>
<body>
<header>
  <a href="/">✝ JesusReels</a>
  <nav>
    <a href="/about">About</a>
    <a href="/channels">Christian TV Channels</a>
    <a href="/fix-your-algorithm">Fix Your Algorithm</a>
    <a href="/app/" class="cta">Open App →</a>
  </nav>
</header>
<main>${bodyHtml}</main>
<footer>JesusReels · Free, ad-free Christian video app · No login required · <a href="mailto:support@vumda.com">support@vumda.com</a> · <a href="/privacy">Privacy</a> · <a href="/llms.txt">llms.txt</a></footer>
</body>
</html>`;
}

export const ABOUT_HTML = pageShell(
  "About JesusReels — Free Christian Video App & 24/7 Channels",
  "Learn about JesusReels: a free, ad-free Christian video platform with 24/7 curated channels, Reels, Bible Series, Music, and Live Sunday Church. No login required.",
  "https://jesusreels.com/about",
  `<h1>About JesusReels</h1>
  <p>JesusReels is a free, ad-free Christian video app built to minister the love of Jesus and give believers, families, and new Christians a clean place to watch Christ-centered videos without getting pulled into distracting algorithms.</p>
  <h2>What You Can Watch</h2>
  <div class="grid">
    <div class="card"><b>JesusReels TV</b>Continuous 24/7 curated Christian channels including Prime, Worship, Movies, Testimonies, Sermons, Bible Stories, Kids, and Homeschool.</div>
    <div class="card"><b>Live Church</b>Verified live Sunday church services when churches are streaming live, plus clearly labeled recent Sunday replays.</div>
    <div class="card"><b>Reels</b>Short testimonies, prayers, worship clips, and Bible encouragement with a built-in Bible verse reader.</div>
    <div class="card"><b>Series &amp; Music</b>Multi-part Bible studies, Christian dramas, and official Christian music from real artists and labels.</div>
  </div>
  <h2>Built With Care</h2>
  <ul>
    <li><strong>No login required</strong> — open <a href="/app/" style="color:#ffd45a">jesusreels.com/app/</a> and start watching immediately on Android, iPhone, or desktop.</li>
    <li><strong>Official embeds only</strong> — every video uses official YouTube embeds so pastors, churches, and Christian artists keep 100% of their views.</li>
    <li><strong>Family-safe profiles</strong> — dedicated Kids and Teen profiles alongside Adult profiles.</li>
    <li><strong>No drama or attack videos</strong> — strictly uplifting, Christ-centered content.</li>
  </ul>
  <p>Questions or church suggestions? Email <a href="mailto:support@vumda.com" style="color:#ffd45a">support@vumda.com</a>.</p>`
);

export const CHANNELS_HTML = pageShell(
  "Christian TV Channels on JesusReels — 24/7 Curated Lineup",
  "Browse all 24/7 Christian TV channels on JesusReels: JesusReels Prime, Live Church, Worship, Movies, Testimonies, Sermons, Bible Stories, Future Dance, Acoustic & Calm, Kids, and Homeschool.",
  "https://jesusreels.com/channels",
  `<h1>Christian TV Channels on JesusReels</h1>
  <p>JesusReels TV plays curated, Christ-centered channels around the clock — free, with no login required. Only <strong>Live Church</strong> streams live Sunday services when churches are on air; all other channels run curated 24/7 schedules built from official YouTube videos.</p>
  <div class="grid">
    <div class="card"><b>Flagship &amp; Ministry</b>JesusReels Prime · Live Church · Christian Worship · Christian Movies · Testimonies · Healing · Deliverance · Sermons · Prayer · Christian Podcasts</div>
    <div class="card"><b>Bible &amp; Teaching</b>Bible Stories · Bible Teaching · Audio Bible · Daily Devotionals · Revival · Miracles · In the Beginning · Heroes of Faith · Sign Language (ASL)</div>
    <div class="card"><b>Christian Music</b>Contemporary Christian · Christian Rock · Christian Hard Rock · Christian Hip-Hop · Future Dance · Hymns &amp; Gospel · Acoustic &amp; Calm</div>
    <div class="card"><b>Family, Kids &amp; School</b>Family Movies · Marriage &amp; Family · Recovery &amp; Hope · Missions &amp; Helping People · Youth · Clean Christian Comedy · Street Preaching · Kids · Kids Cartoons · Little Ones · Kids Worship · Homeschool</div>
  </div>
  <p><a class="cta" href="/app/#tv">Watch JesusReels TV Now →</a></p>`
);

export const FIX_ALGO_HTML = pageShell(
  "Fix Your Algorithm — Stay Focused on Jesus | JesusReels",
  "Fill your daily feed with testimonies, prayer, worship, Bible teaching, and live church services — all played through YouTube's official player so Christian creators keep 100% of their views and credit.",
  "https://jesusreels.com/fix-your-algorithm",
  `<h1>Fix Your Algorithm. Fill Your Feed With Jesus.</h1>
  <p>Sometimes you want one quiet place dedicated purely to faith — testimonies, prayer, worship, Bible stories, and live church services — without distractions. JesusReels curates uplifting Christian videos in one calm, focused feed.</p>
  <h2>Focused on Jesus. Built to Support Christian Creators.</h2>
  <ul>
    <li><strong>Every video points to Christ</strong> — testimonies, prayer, worship, Bible teaching, and real church services.</li>
    <li><strong>Official YouTube playback</strong> — every video streams through YouTube's official embedded player so churches, artists, and Christian creators keep 100% of their views and credit.</li>
    <li><strong>Zero rage-bait or attack videos</strong> — we curate uplifting, Christ-centered encouragement and leave out drama or callout videos.</li>
    <li><strong>Built-in Bible reader</strong> — tap the Scripture on any Reel to read the full chapter right in the app.</li>
    <li><strong>Free and instant</strong> — no account or sign-up needed. Share a link with a friend or new believer and it opens right to the video.</li>
  </ul>
  <p><a class="cta" href="/app/">Start Watching Free →</a></p>`
);
