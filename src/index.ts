interface Collection {
  id: string;
  slug: string;
  title: string;
  summary: string;
  sort_order: number;
}

interface Artwork {
  id: string;
  collection_id: string;
  slug: string;
  title: string;
  caption: string | null;
  r2_key: string;
  alt: string;
  sort_order: number;
  featured: number;
}

const SITE = {
  name: "Riley Phillips",
  email: "riley@rileyphillips.art",
  tagline: "Illustration, character design, and imagined worlds.",
  description:
    "Illustration and character design by Riley Phillips. Professional animation work, Solo Joe 3, Willows, and personal projects.",
};

const INQUIRY_TYPES = new Set([
  "commission",
  "client",
  "print",
  "original",
  "collaboration",
  "other",
]);

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    try {
      if (url.pathname.startsWith("/media/")) {
        return serveMedia(url.pathname.slice("/media/".length), env);
      }

      if (url.pathname === "/api/inquiries" && request.method === "POST") {
        return handleInquiry(request, env);
      }

      if (url.pathname.startsWith("/assets/") || url.pathname === "/favicon.png" || url.pathname === "/styles.css" || url.pathname === "/app.js") {
        return env.ASSETS.fetch(request);
      }

      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method not allowed", { status: 405 });
      }

      return renderPage(url, env);
    } catch (error) {
      console.error(JSON.stringify({ message: "request_failed", error: String(error) }));
      return htmlResponse(layout("Something went wrong", "<p>Please try again in a moment.</p>", url.pathname), 500);
    }
  },
} satisfies ExportedHandler<Env>;

async function serveMedia(key: string, env: Env): Promise<Response> {
  if (!key || key.includes("..")) {
    return new Response("Not found", { status: 404 });
  }
  const object = await env.ARTWORK.get(key);
  if (!object) {
    return new Response("Not found", { status: 404 });
  }
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=86400");
  return new Response(object.body, { headers });
}

async function handleInquiry(request: Request, env: Env): Promise<Response> {
  const form = await request.formData();
  const honeypot = String(form.get("company") || "").trim();
  if (honeypot) {
    return redirect("/contact?sent=1");
  }

  const name = String(form.get("name") || "").trim();
  const email = String(form.get("email") || "").trim();
  const inquiryType = String(form.get("inquiry_type") || "").trim();
  const message = String(form.get("message") || "").trim();

  if (!name || name.length > 120 || !isEmail(email) || !INQUIRY_TYPES.has(inquiryType) || message.length < 10 || message.length > 4000) {
    return redirect("/contact?error=1");
  }

  await env.DB.prepare(
    "INSERT INTO inquiries (id, created_at, name, email, inquiry_type, message, status) VALUES (?, ?, ?, ?, ?, ?, 'new')",
  )
    .bind(crypto.randomUUID(), new Date().toISOString(), name, email, inquiryType, message)
    .run();

  console.log(JSON.stringify({ message: "inquiry_saved", inquiryType }));
  return redirect("/contact?sent=1");
}

async function renderPage(url: URL, env: Env): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (path === "/") return htmlResponse(await homePage(env));
  if (path === "/work") return htmlResponse(await workIndex(env));
  if (path.startsWith("/work/")) return htmlResponse(await collectionPage(env, path.slice("/work/".length)));
  if (path === "/about") return htmlResponse(aboutPage());
  if (path === "/hire") return htmlResponse(hirePage());
  if (path === "/shop") return htmlResponse(await shopPage(env));
  if (path === "/contact") return htmlResponse(contactPage(url));
  if (path === "/privacy") return htmlResponse(privacyPage());
  if (path === "/terms") return htmlResponse(termsPage());
  return htmlResponse(layout("Page not found", "<p>That page is not in the portfolio.</p><p><a href='/'>Back to work</a></p>", path), 404);
}

async function homePage(env: Env): Promise<string> {
  const [collections, featured] = await Promise.all([listCollections(env), listFeatured(env)]);
  const hero = featured[0];
  const collectionCards = await Promise.all(
    collections.map(async (collection) => {
      const cover = await firstArtwork(env, collection.id);
      return `<article class="card">
        <a href="/work/${escapeHtml(collection.slug)}">
          ${cover ? `<img src="${mediaUrl(cover.r2_key)}" alt="${escapeHtml(cover.alt)}">` : ""}
          <h3>${escapeHtml(collection.title)}</h3>
          <p>${escapeHtml(collection.summary)}</p>
        </a>
      </article>`;
    }),
  );

  const body = `
    <section class="hero">
      <div>
        <h1>Characters, paintings, and stories with a pulse.</h1>
        <p>${escapeHtml(SITE.description)} Available for illustration, character design, and collaborations.</p>
        <div class="actions">
          <a class="button" href="/hire">Hire Riley</a>
          <a class="button secondary" href="/shop">Prints and originals</a>
        </div>
      </div>
      ${hero ? `<figure class="hero-art"><img src="${mediaUrl(hero.r2_key)}" alt="${escapeHtml(hero.alt)}"></figure>` : ""}
    </section>
    <section class="section">
      <h2>Selected work</h2>
      <p class="lede">A short set of pieces for art directors, collaborators, and collectors.</p>
      <div class="artwork-grid">${featured.map(artworkTile).join("")}</div>
    </section>
    <section class="section">
      <h2>Collections</h2>
      <p class="lede">Professional animation work sits beside personal projects, each with its own page.</p>
      <div class="collection-grid">${collectionCards.join("")}</div>
    </section>
    ${lightbox()}
  `;
  return layout("Illustration and Character Design", body, "/");
}

async function workIndex(env: Env): Promise<string> {
  const collections = await listCollections(env);
  const cards = await Promise.all(
    collections.map(async (collection) => {
      const cover = await firstArtwork(env, collection.id);
      return `<article class="card">
        <a href="/work/${escapeHtml(collection.slug)}">
          ${cover ? `<img src="${mediaUrl(cover.r2_key)}" alt="${escapeHtml(cover.alt)}">` : ""}
          <h3>${escapeHtml(collection.title)}</h3>
          <p>${escapeHtml(collection.summary)}</p>
        </a>
      </article>`;
    }),
  );
  return layout("Work", `<section class="page-title"><h1>Work</h1><p class="lede">Four bodies of work, from studio character design to personal visual development.</p></section><section class="section"><div class="collection-grid">${cards.join("")}</div></section>`, "/work");
}

async function collectionPage(env: Env, slug: string): Promise<string> {
  const collection = await env.DB.prepare("SELECT * FROM collections WHERE slug = ?").bind(slug).first<Collection>();
  if (!collection) {
    return layout("Collection not found", "<p>That collection is not in the portfolio.</p>", "/work");
  }
  const artworks = await env.DB.prepare("SELECT * FROM artworks WHERE collection_id = ? ORDER BY sort_order").bind(collection.id).all<Artwork>();
  const tiles = (artworks.results || []).map(artworkTile).join("");
  return layout(
    collection.title,
    `<section class="page-title"><h1>${escapeHtml(collection.title)}</h1><p class="lede">${escapeHtml(collection.summary)}</p></section>
     <section class="section"><div class="artwork-grid">${tiles}</div></section>
     ${lightbox()}`,
    "/work",
  );
}

function aboutPage(): string {
  return layout(
    "About",
    `<section class="page-title"><h1>About Riley</h1></section>
     <section class="section prose">
       <p>Riley Phillips works in illustration, character design, and visual storytelling.</p>
       <p>Professional work includes character design for Warner Bros. Animation Studios’ Unikitty! and Teen Titans GO!, character development for DHX Media, and background paintings for Tic Toc Games.</p>
       <p>Personal projects include Solo Joe 3, a rock-climbing game collaboration with Dana Harrington, and Willows, an alternate take on Kenneth Grahame’s The Wind in the Willows.</p>
       <p>For commissions, client work, prints, or originals, <a href="/contact">send a note</a>.</p>
     </section>`,
    "/about",
  );
}

function hirePage(): string {
  return layout(
    "Hire",
    `<section class="page-title"><h1>Hire Riley</h1><p class="lede">Illustration and character design for animation, games, publishing, and personal commissions.</p></section>
     <section class="section">
       <div class="service-grid">
         <article class="service"><h3>Character design</h3><p>Lineups, expressions, and model-ready characters for animation and games.</p></article>
         <article class="service"><h3>Illustration</h3><p>Key art, editorial images, and painted scenes with a clear story beat.</p></article>
         <article class="service"><h3>Visual development</h3><p>Worlds, props, and style frames that set the look of a project.</p></article>
         <article class="service"><h3>Background painting</h3><p>Environments and painted backgrounds for games and animated work.</p></article>
       </div>
     </section>
     <section class="section prose">
       <p>Share the brief, timeline, usage, and budget range. Riley will reply with availability and next steps. A commission starts only after scope and fees are agreed in writing.</p>
       <p><a class="button" href="/contact?type=client">Start a project inquiry</a></p>
     </section>`,
    "/hire",
  );
}

async function shopPage(env: Env): Promise<string> {
  const featured = await listFeatured(env);
  return layout(
    "Shop",
    `<section class="page-title"><h1>Prints and originals</h1><p class="lede">Selected pieces can be discussed as prints or originals. Availability, size, and price are confirmed by email before any sale.</p></section>
     <section class="section"><div class="artwork-grid">${featured.map(artworkTile).join("")}</div></section>
     <section class="section prose">
       <p>Tell Riley which piece you are interested in, whether you want a print or an original, and where it should ship. US and international requests are welcome.</p>
       <p><a class="button" href="/contact?type=print">Ask about a piece</a></p>
     </section>
     ${lightbox()}`,
    "/shop",
  );
}

function contactPage(url: URL): string {
  const sent = url.searchParams.get("sent") === "1";
  const error = url.searchParams.get("error") === "1";
  const selected = url.searchParams.get("type") || "commission";
  const options = [
    ["commission", "Commission"],
    ["client", "Client project"],
    ["print", "Print"],
    ["original", "Original artwork"],
    ["collaboration", "Collaboration"],
    ["other", "Something else"],
  ]
    .map(([value, label]) => `<option value="${value}" ${selected === value ? "selected" : ""}>${label}</option>`)
    .join("");

  return layout(
    "Contact",
    `<section class="page-title"><h1>Let’s start a conversation.</h1><p class="lede">For illustration, character design, prints, or a simple hello. You can also write to <a href="mailto:${SITE.email}">${SITE.email}</a>.</p></section>
     <section class="section">
       ${sent ? `<p class="notice">Thank you. Your message is saved and Riley will reply by email.</p>` : ""}
       ${error ? `<p class="notice error">Please check your name, email, and message, then try again.</p>` : ""}
       ${sent ? "" : `<form class="form" method="post" action="/api/inquiries">
         <label class="hp">Company <input type="text" name="company" tabindex="-1" autocomplete="off"></label>
         <label>Name <input name="name" required maxlength="120"></label>
         <label>Email <input type="email" name="email" required maxlength="200"></label>
         <label>I’m writing about <select name="inquiry_type">${options}</select></label>
         <label>Message <textarea name="message" required minlength="10" maxlength="4000"></textarea></label>
         <button class="button" type="submit">Send message</button>
       </form>`}
     </section>`,
    "/contact",
  );
}

function privacyPage(): string {
  return layout(
    "Privacy",
    `<section class="page-title"><h1>Privacy policy</h1></section>
     <section class="section prose">
       <p>The contact form collects your name, email address, inquiry type, and message so Riley can reply.</p>
       <p>Messages are stored privately in the site database. They are used only to respond to the inquiry and keep a record of the conversation.</p>
       <p>To request access, correction, or deletion, email <a href="mailto:${SITE.email}">${SITE.email}</a>.</p>
     </section>`,
    "/privacy",
  );
}

function termsPage(): string {
  return layout(
    "Terms",
    `<section class="page-title"><h1>Terms of use</h1></section>
     <section class="section prose">
       <p>Artwork on this site remains the property of Riley Phillips and other rights holders. Viewing the portfolio does not grant a license to copy, sell, or reuse the work.</p>
       <p>Sending an inquiry does not create a commission or sale. Scope, fees, usage rights, and shipping are agreed separately in writing.</p>
       <p>Questions about permissions can be sent to <a href="mailto:${SITE.email}">${SITE.email}</a>.</p>
     </section>`,
    "/terms",
  );
}

async function listCollections(env: Env): Promise<Collection[]> {
  const result = await env.DB.prepare("SELECT * FROM collections ORDER BY sort_order").all<Collection>();
  return result.results || [];
}

async function listFeatured(env: Env): Promise<Artwork[]> {
  const result = await env.DB.prepare(
    "SELECT * FROM artworks WHERE featured = 1 ORDER BY CASE id WHEN 'art-01' THEN 0 WHEN 'art-02' THEN 1 WHEN 'art-03' THEN 2 WHEN 'art-04' THEN 3 WHEN 'art-06' THEN 4 ELSE 5 END",
  ).all<Artwork>();
  return result.results || [];
}

async function firstArtwork(env: Env, collectionId: string): Promise<Artwork | null> {
  return env.DB.prepare("SELECT * FROM artworks WHERE collection_id = ? ORDER BY sort_order LIMIT 1").bind(collectionId).first<Artwork>();
}

function artworkTile(artwork: Artwork): string {
  return `<article class="artwork-tile">
    <button type="button" data-artwork data-src="${mediaUrl(artwork.r2_key)}" data-alt="${escapeHtml(artwork.alt)}" style="all:unset;cursor:pointer;display:block;width:100%">
      <img src="${mediaUrl(artwork.r2_key)}" alt="${escapeHtml(artwork.alt)}" loading="lazy">
      <h3>${escapeHtml(artwork.title)}</h3>
    </button>
  </article>`;
}

function lightbox(): string {
  return `<dialog class="lightbox" data-lightbox><button type="button" class="lightbox-close" data-close>Close</button><img alt=""><p></p></dialog>`;
}

function layout(title: string, body: string, currentPath: string): string {
  const nav = [
    ["/", "Work"],
    ["/hire", "Hire"],
    ["/shop", "Shop"],
    ["/about", "About"],
    ["/contact", "Contact"],
  ]
    .map(([href, label]) => {
      const current = href === "/" ? currentPath === "/" || currentPath.startsWith("/work") : currentPath === href;
      return `<a href="${href}" ${current ? 'aria-current="page"' : ""}>${label}</a>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} — ${SITE.name}</title>
  <meta name="description" content="${escapeHtml(SITE.description)}">
  <meta property="og:title" content="${escapeHtml(title)} — ${SITE.name}">
  <meta property="og:description" content="${escapeHtml(SITE.description)}">
  <meta property="og:type" content="website">
  <link rel="icon" href="/favicon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <a class="wordmark" href="/">${SITE.name}</a>
    <nav aria-label="Main">${nav}</nav>
  </header>
  <main id="main">${body}</main>
  <footer class="site-footer">
    <span>© 2026 ${SITE.name}</span>
    <span><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="mailto:${SITE.email}">${SITE.email}</a></span>
  </footer>
  <script src="/app.js" defer></script>
</body>
</html>`;
}

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function redirect(location: string): Response {
  return new Response(null, { status: 303, headers: { location } });
}

function mediaUrl(key: string): string {
  return `/media/${key.split("/").map(encodeURIComponent).join("/")}`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200;
}
