const downloads = document.querySelectorAll("[data-official-apk]");

async function refreshDownloads() {
  await Promise.all(Array.from(downloads, async (download) => {
    try {
      const response = await fetch(download.href, {
        method: "HEAD",
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(6000),
      });
      download.hidden = !response.ok ||
        response.headers.get("content-type") !== "application/vnd.android.package-archive";
    } catch {
      download.hidden = true;
    }
  }));
}

window.addEventListener("pageshow", refreshDownloads);
window.addEventListener("online", refreshDownloads);
