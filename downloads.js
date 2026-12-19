const downloads = document.querySelectorAll("[data-official-apk]");

// Preencher somente com o endereço público depois da aprovação de cada app.
const playStore = { passageiro: null, motorista: null };
for (const link of document.querySelectorAll("[data-play-store]")) {
  const url = playStore[link.dataset.playStore];
  if (url) {
    link.href = url;
    link.hidden = false;
  }
}

async function refreshDownloads() {
  await Promise.all(Array.from(downloads, async (download) => {
    const role = download.dataset.officialApk;
    const placeholder = document.querySelector(`[data-unpublished="${role}"]`);
    const status = document.getElementById(`status-${role}`);
    let available = false;
    let message = "Não foi possível verificar a publicação";
    try {
      const response = await fetch(download.href, {
        method: "HEAD",
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(6000),
      });
      available = response.ok &&
        response.headers.get("content-type") === "application/vnd.android.package-archive";
      if (available) {
        message = "APK oficial para Android";
      } else if (response.status === 404) {
        message = "APK oficial ainda não publicado";
      }
    } catch {
      // Keep the download disabled when the server cannot be checked.
    }
    download.hidden = !available;
    placeholder.hidden = available;
    status.textContent = message;
  }));
}

window.addEventListener("pageshow", refreshDownloads);
window.addEventListener("online", refreshDownloads);

const categoryNames = {
  economico: "Econômico", normal: "Normal", prioridade: "Prioridade", moto: "Moto",
};

async function refreshCoverage() {
  const list = document.getElementById("coverage-cities");
  const status = document.getElementById("coverage-status");
  try {
    const response = await fetch(
      "https://leva-mim-download.chamaichamouchegou.workers.dev/cobertura.json",
      { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(6000) },
    );
    if (!response.ok) return;
    const cities = await response.json();
    if (!Array.isArray(cities)) return;
    const cards = cities.map(({ name, uf, categories }) => {
      const card = document.createElement("article");
      card.className = "card city";
      const title = document.createElement("h3");
      const state = document.createElement("span");
      state.textContent = uf;
      title.append(name + " ", state);
      const services = document.createElement("p");
      services.textContent = Object.keys(categoryNames)
        .filter((category) => categories.includes(category))
        .map((category) => categoryNames[category])
        .join(" · ");
      card.append(title, services);
      return card;
    });
    list.replaceChildren(...cards);
    status.textContent = cities.length
      ? "Municípios com liberação comercial registrada. Consulte no aplicativo a disponibilidade para seu endereço e horário."
      : "Nenhum município com liberação comercial ativa no momento.";
  } catch {
    // Keep the dated snapshot if live coverage cannot be loaded.
  }
}

window.addEventListener("pageshow", refreshCoverage);
window.addEventListener("online", refreshCoverage);
