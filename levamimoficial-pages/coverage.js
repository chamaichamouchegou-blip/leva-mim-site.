(() => {
  const field = document.getElementById("coverage-search");
  const stateField = document.getElementById("coverage-state");
  const status = document.getElementById("coverage-status");
  const list = document.getElementById("coverage-cities");
  const states = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
  const stateLabels = new Map(Object.entries({
    AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará",
    DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão",
    MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará",
    PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro",
    RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima",
    SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
  }));
  const serviceNames = { economico: "Econômico", normal: "Normal", prioridade: "Prioridade", moto: "Moto", entrega: "Entrega" };
  const endpoint = "https://leva-mim-download.chamaichamouchegou.workers.dev/cobertura.json";
  const fold = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
  const key = (name, uf) => uf + ":" + fold(name);
  const collator = new Intl.Collator("pt-BR");
  const groups = new Map();
  let active = null;
  let activeSignature;
  let requesting = false;
  let coverageFailed = false;

  function text(tag, value, className) {
    const node = document.createElement(tag);
    node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  function cityCard(city, uf) {
    const categories = active?.get(key(city, uf));
    const card = text("article", "", "card city");
    const availability = categories ? "Disponível" : active ? "Em breve" : "Status indisponível";
    card.append(text("h4", city), text("p", availability, categories ? "city-available" : "city-status"));
    const services = categories?.map(value => serviceNames[value]).filter(Boolean).join(" · ");
    if (services) card.append(text("p", services));
    return card;
  }

  function section(uf, cities, expanded) {
    const details = text("details", "", "coverage-state");
    const cards = text("div", "", "two-columns");
    const showMore = text("button", "Ver mais municípios", "button coverage-more");
    showMore.type = "button";
    let loaded = 0;
    const append = () => {
      cards.append(...cities.slice(loaded, loaded + 24).map(city => cityCard(city, uf)));
      loaded = cards.children.length;
      showMore.hidden = loaded >= cities.length;
    };
    showMore.addEventListener("click", () => {
      const next = loaded;
      append();
      const heading = cards.children[next]?.querySelector("h4");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: "nearest" });
      }
    });
    details.dataset.uf = uf;
    details.append(text("summary", stateLabels.get(uf) + " · " + cities.length.toLocaleString("pt-BR")), cards, showMore);
    details.open = expanded;
    if (expanded) launch();
    details.addEventListener("toggle", () => { if (details.open && loaded === 0) launch(); });
    function launch() {
      const sorted = cities.sort((a, b) =>
        Number(!!active?.has(key(b, uf))) - Number(!!active?.has(key(a, uf))) || collator.compare(a, b));
      if (sorted.length) append();
    }
    return details;
  }

  function render(preserve) {
    const open = new Set(Array.from(list.querySelectorAll("details[open]"), node => node.dataset.uf));
    const query = fold(field.value.trim());
    const choice = stateField.value;
    let visible = 0;
    const nodes = [];
    for (const uf of states) {
      if (choice && choice !== uf) continue;
      const cities = groups.get(uf).filter(city => !query || fold(city).includes(query));
      visible += cities.length;
      if (cities.length) {
        const expanded = preserve ? open.has(uf) : !!query || !!choice ||
          cities.some(city => active?.has(key(city, uf)));
        nodes.push(section(uf, cities, expanded));
      }
    }
    list.replaceChildren(...nodes);
    status.textContent = visible === 1 ? "1 município encontrado."
      : visible ? visible.toLocaleString("pt-BR") + " municípios encontrados." : "Nenhum município encontrado.";
    if (!active) status.textContent += coverageFailed
      ? " A disponibilidade ao vivo não pôde ser confirmada." : " Consultando disponibilidade.";
  }

  async function refresh() {
    if (requesting || !groups.size) return;
    requesting = true;
    try {
      const response = await fetch(endpoint, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error("Cobertura indisponível.");
      const data = await response.json();
      if (!Array.isArray(data) || !data.every(row =>
        typeof row.name === "string" && stateLabels.has(row.uf) && Array.isArray(row.categories))) {
        throw new Error("Cobertura inválida.");
      }
      coverageFailed = false;
      const signature = JSON.stringify(data);
      if (signature !== activeSignature) {
        const hadData = active !== null;
        active = new Map(data.map(row => [key(row.name, row.uf), row.categories]));
        activeSignature = signature;
        render(hadData);
      }
    } catch {
      if (active !== null || !coverageFailed) {
        coverageFailed = true;
        active = null;
        activeSignature = undefined;
        render(true);
      }
    } finally {
      requesting = false;
    }
  }

  async function load() {
    try {
      const response = await fetch("municipios.json");
      if (!response.ok) throw new Error("Catálogo indisponível.");
      const catalog = await response.json();
      for (const uf of states) groups.set(uf, []);
      for (const [city, uf] of catalog) groups.get(uf).push(city);
      for (const [uf, label] of [...stateLabels].sort((a, b) => collator.compare(a[1], b[1]))) {
        stateField.add(new Option(label, uf));
      }
      document.getElementById("coverage-filters").hidden = false;
      field.addEventListener("input", () => render(false));
      stateField.addEventListener("change", () => render(false));
      render(false);
      await refresh();
      window.addEventListener("online", refresh);
      window.addEventListener("pageshow", refresh);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
      window.setInterval(() => { if (!document.hidden) refresh(); }, 60000);
    } catch {
      status.textContent = "Não foi possível carregar o catálogo. Recarregue a página para tentar novamente.";
    }
  }

  load();
})();
