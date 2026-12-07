// The HTML link opens the latest release even if the API is unavailable.
async function showLatestDownload() {
  const repo = "a33633/lingque-android";
  const response = await fetch("https://api.github.com/repos/" + repo + "/releases/latest", {
    credentials: "omit",
    referrerPolicy: "no-referrer"
  });
  if (!response.ok) return;
  const release = await response.json();
  if (release.draft || release.prerelease || !Array.isArray(release.assets) || typeof release.tag_name !== "string") return;

  const apks = release.assets.filter(asset => asset.state === "uploaded" && /\.apk$/i.test(asset.name) && asset.size > 0);
  const version = release.tag_name.replace(/^v/i, "");
  const asset = apks.find(item => item.name === "shixun-" + version + ".apk") || (apks.length === 1 ? apks[0] : null);
  if (!asset) return;
  const url = new URL(asset.browser_download_url);
  if (url.origin !== "https://github.com" || !url.pathname.startsWith("/" + repo + "/releases/download/")) return;

  document.getElementById("download").href = url.href;
  const sizeMiB = (asset.size / 1048576).toFixed(1);
  document.getElementById("release-meta").textContent = " · " + release.tag_name + " · " + sizeMiB + " MiB";
}

showLatestDownload().catch(() => { /* Keep the release-page link available. */ });
