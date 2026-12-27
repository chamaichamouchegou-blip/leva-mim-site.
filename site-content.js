(() => {
  const host = "https://leva-mim-download.chamaichamouchegou.workers.dev";
  const labels = { news: "Notícia", notice: "Comunicado", promotion: "Promoção", campaign: "Campanha" };
  const textFields = {
    hero_title: "#apresentacao", hero_text: ".hero p", brand_name: ".wordmark",
    nav_apps: '.navlinks a[href="#downloads"]', nav_coverage: '.navlinks a[href="#cobertura"]',
    nav_drivers: '.navlinks a[href="#motoristas"]', nav_contact: '.navlinks a[href="#contato"]',
    hero_apps: '.hero-actions a[href="#downloads"]', hero_coverage: '.hero-actions a[href="#cobertura"]',
    downloads_title: "#downloads-title", passenger_title: ".app-passenger h3", passenger_text: ".app-passenger p",
    passenger_download: '[data-official-apk="passageiro"], [data-unpublished="passageiro"]',
    driver_title: ".app-driver h3", driver_text: ".app-driver p",
    driver_download: '[data-official-apk="motorista"], [data-unpublished="motorista"]',
    coverage_title: "#cobertura-title", services_title: "#servicos-title",
    services_trips: "#servicos article:first-child p", services_programs: "#servicos article:last-child p",
    drivers_title: "#motoristas-title", drivers_text: "#motoristas p", driver_cta: "#motoristas .button",
    posts_title: "#publicacoes-title", contact_title: "#contato-title",
    partner_label: '#contato a[href^="mailto:"][href*="Parceria"]',
    company: ".footer-content p, #empresa p:first-of-type", documents_title: "#documentos-title",
  };

  function safeUrl(value) {
    if (typeof value !== "string" || value.length > 1000) return null;
    if (/^#[a-z0-9_-]+$/i.test(value)) return value;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch { /* Ignore malformed links. */ }
    return null;
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function link(text, url) {
    const item = element("a", text);
    item.href = url;
    item.rel = "noreferrer";
    return item;
  }

  function addLink(parent, text, url) {
    parent.append(element("li"));
    parent.lastElementChild.append(link(text, url));
    parent.hidden = false;
  }

  function media(entry) {
    if (!/^[0-9a-f-]{36}\.(png|jpg|webp|mp4)$/.test(entry.media ?? "")) return null;
    const video = entry.media.endsWith(".mp4");
    const node = element(video ? "video" : "img", null, "site-post-media");
    node.src = host + "/site-media/" + entry.media;
    if (video) {
      node.controls = true;
      node.preload = "metadata";
      node.playsInline = true;
      node.setAttribute("aria-label", entry.alt || entry.title);
    } else {
      node.alt = entry.alt ?? "";
      node.loading = "lazy";
    }
    return node;
  }

  function card(entry, tag, className) {
    const node = element(tag, null, className);
    if (labels[entry.kind]) node.append(element("span", labels[entry.kind], "site-badge"));
    node.append(element(entry.kind === "document" ? "h2" : "h3", entry.title));
    if (entry.body) node.append(element("p", entry.body, "site-body"));
    const visual = media(entry);
    if (visual) node.append(visual);
    const url = safeUrl(entry.url);
    if (url) {
      const action = link("Abrir link de " + entry.title, url);
      action.className = "site-card-link";
      node.append(action);
    }
    return node;
  }

  function shareLinks(entry) {
    const url = new URL("https://leva-mim-download.chamaichamouchegou.workers.dev/");
    url.hash = "publicacao-" + entry.id;
    const controls = element("div", null, "site-share");
    const whatsapp = new URL("https://wa.me/");
    whatsapp.searchParams.set("text", entry.title + " " + url.href);
    controls.append(link("Compartilhar no WhatsApp", whatsapp.href));
    const feedback = element("span");
    feedback.setAttribute("role", "status");
    const share = element("button", navigator.share ? "Compartilhar" : "Copiar link");
    share.type = "button";
    share.addEventListener("click", async () => {
      try {
        if (navigator.share) {
          await navigator.share({ title: entry.title, url: url.href });
        } else {
          await navigator.clipboard.writeText(url.href);
          feedback.textContent = "Link copiado.";
        }
      } catch (error) {
        if (error.name === "AbortError") return;
        feedback.replaceChildren(link("Abrir link da publicação", url.href));
      }
    });
    controls.append(share, feedback);
    return controls;
  }

  function paintColor(background, text, hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex ?? "")) return;
    const rgb = hex.slice(1).match(/../g).map((pair) => {
      const component = parseInt(pair, 16) / 255;
      return component <= .04045 ? component / 12.92 : ((component + .055) / 1.055) ** 2.4;
    });
    const luminance = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
    document.documentElement.style.setProperty(background, hex);
    document.documentElement.style.setProperty(text, luminance < .18 ? "#fff" : "#000");
  }

  function apply({ fields = {}, entries = [] }) {
    for (const [key, selector] of Object.entries(textFields)) {
      if (fields[key]) {
        const value = key === "company" && typeof fields[key] === "string" && fields[key].replace(/[\s./-]/g, "").includes("70307331000154")
          ? "LEVA MIM TECNOLOGIA E MOBILIDADE INOVA SIMPLES (I.S.) · CNPJ 70.899.833/0001-11"
          : fields[key];
        document.querySelectorAll(selector).forEach((node) => { node.textContent = value; });
      }
    }
    if (fields.title) document.title = fields.title;
    if (fields.description) document.querySelector('meta[name="description"]')?.setAttribute("content", fields.description);
    paintColor("--passenger", "--passenger-ink", fields.passenger_color);
    paintColor("--driver", "--driver-ink", fields.driver_color);
    paintColor("--gold", "--accent-ink", fields.accent_color);

    const logo = document.querySelector("[data-site-logo]");
    if (logo && /^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(fields.logo ?? "")) {
      logo.src = host + "/site-media/" + fields.logo;
      logo.alt = "Logotipo oficial do LEVA-MIM";
    }
    const banner = document.getElementById("site-banner");
    if (banner && fields.banner) {
      const visual = media({ media: fields.banner, alt: fields.banner_alt });
      if (visual) { banner.append(visual); banner.hidden = false; }
    }
    if (/^[1-9][0-9]{9,14}$/.test(fields.whatsapp ?? "")) {
      for (const item of document.querySelectorAll('a[href^="https://wa.me/"]')) {
        const url = new URL(item.href);
        url.pathname = "/" + fields.whatsapp;
        item.href = url.href;
      }
    }
    if (/^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(fields.email ?? "")) {
      for (const item of document.querySelectorAll('a[href^="mailto:"]')) {
        const query = new URL(item.href).search;
        const configuredEmail = fields.email.toLowerCase();
        const institutionalEmail = ["chamaichamouchegou@gmail.com", "leva-mim-oficial@gmail.com", "levamimoficial@gmail.com"].includes(configuredEmail)
          ? "levamimoficial@gmail.com" : fields.email;
        item.href = "mailto:" + institutionalEmail + query;
      }
    }
    const social = document.getElementById("site-social");
    if (social) for (const [key, title] of [["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"]]) {
      const url = safeUrl(fields[key]);
      if (url) addLink(social, title, url);
    }

    const documents = document.getElementById("documentos-publicados");
    const policies = { privacy: "privacidade", passenger_terms: "passageiro", driver_terms: "motorista",
      cancellation: "cancelamento", safety: "seguranca" };
    if (documents) {
      for (const [key, id] of Object.entries(policies)) {
        if (!fields[key]) continue;
        const section = document.getElementById(id);
        section.replaceChildren(section.querySelector("h2"), element("p", fields[key], "site-body"));
      }
      if (Object.keys(policies).every((key) => fields[key])) {
        document.getElementById("documentos-aviso").hidden = true;
      }
    }

    for (const entry of entries) {
      if (entry.kind === "menu") {
        const nav = document.querySelector(".navlinks");
        const url = safeUrl(entry.url);
        if (nav && url) nav.append(link(entry.title, url));
      } else if (entry.kind === "document") {
        const id = "doc-" + entry.id;
        if (documents) {
          const section = card(entry, "section", "document-section");
          section.id = id;
          documents.append(section);
        } else {
          const extra = document.getElementById("documentos-extras");
          if (extra) addLink(extra, entry.title, "documentos.html#" + id);
        }
      } else if (Object.hasOwn(labels, entry.kind)) {
        const section = document.getElementById("publicacoes");
        if (section) {
          const post = card(entry, "article", "card");
          post.id = "publicacao-" + entry.id;
          post.append(shareLinks(entry));
          document.getElementById("publicacoes-lista").append(post);
          section.hidden = false;
        }
      }
    }
    if (/^#(?:doc|publicacao)-[0-9a-f-]{36}$/.test(location.hash)) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  }

  fetch(host + "/site.json", { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(6000) })
    .then((response) => response.ok ? response.json() : null)
    .then((manifest) => { if (manifest) apply(manifest); })
    .catch(() => { /* Use the published static site if the editor service is unavailable. */ });
})();
