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
