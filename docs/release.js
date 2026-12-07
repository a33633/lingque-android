const repo = "a33633/lingque-android";
const releaseRoot = "https://github.com/" + repo + "/releases";
const primaryDownload = document.getElementById("download");
const backupDownload = document.getElementById("backup-download");
const mirror = new URL(backupDownload.href).origin + "/";

async function fetchReleaseJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal
    });
    if (response.ok) return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function showLatestDownload() {
  const release = await fetchReleaseJson("https://api.github.com/repos/" + repo + "/releases/latest");
  if (!release) return;
  if (release.draft || release.prerelease || !Array.isArray(release.assets) || typeof release.tag_name !== "string") return;

  const apks = release.assets.filter(asset => asset.state === "uploaded" && /\.apk$/i.test(asset.name) && asset.size > 0);
  const version = release.tag_name.replace(/^v/i, "");
  const asset = apks.find(item => item.name === "shixun-" + version + ".apk") || (apks.length === 1 ? apks[0] : null);
  if (!asset) return;
  const url = new URL(asset.browser_download_url);
  if (url.origin !== "https://github.com" || !url.pathname.startsWith("/" + repo + "/releases/download/")) return;

  primaryDownload.href = url.href;
  backupDownload.href = mirror + url.href;
  const sizeMiB = (asset.size / 1048576).toFixed(1);
  document.getElementById("release-meta").textContent = " · " + release.tag_name + " · " + sizeMiB + " MiB";
  return true;
}

async function refreshBackupDownload() {
  const manifest = await fetchReleaseJson(mirror + releaseRoot + "/latest/download/update.json");
  if (manifest?.package !== "cn.shixun.reminder" ||
      typeof manifest.version !== "string" || !/^\d+\.\d+\.\d+$/.test(manifest.version)) return;
  const version = manifest.version;
  const url = releaseRoot + "/download/v" + version + "/shixun-" + version + ".apk";
  if (manifest.canonicalUrl === url) backupDownload.href = mirror + url;
}

async function refreshDownloadLinks() {
  // The links in the HTML also work when neither metadata source responds.
  const loaded = await showLatestDownload().catch(() => false);
  if (!loaded) await refreshBackupDownload().catch(() => {});
}

refreshDownloadLinks();
