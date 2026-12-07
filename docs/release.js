const repo = "a33633/lingque-android";
const releaseRoot = "https://github.com/" + repo + "/releases";
const primaryDownload = document.getElementById("download");
const backupDownload = document.getElementById("backup-download");
const backupLabel = backupDownload.querySelector("span");
const backupStatus = document.getElementById("backup-status");
const backupTip = document.getElementById("backup-tip");
const mirrors = ["https://gh-proxy.org/", "https://gh-proxy.com/"];
const apkType = "application/vnd.android.package-archive";
const bundledApk = {
  name: backupDownload.download,
  size: Number(backupDownload.dataset.apkSize),
  sha256: backupDownload.dataset.apkSha256,
  siteUrl: backupDownload.href
};
const bundledVersion = bundledApk.name.slice("shixun-".length, -".apk".length);
bundledApk.url = releaseRoot + "/download/v" + bundledVersion + "/" + bundledApk.name;

primaryDownload.addEventListener("click", () => {
  backupTip.textContent = "下载失败或速度缓慢请使用备用下载";
  backupDownload.setAttribute("aria-describedby", backupTip.id);
});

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

async function loadLatestApk() {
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
  const sizeMiB = (asset.size / 1048576).toFixed(1);
  document.getElementById("release-meta").textContent = " · " + release.tag_name + " · " + sizeMiB + " MiB";
  const sha256 = /^sha256:([0-9a-f]{64})$/i.exec(asset.digest)?.[1].toLowerCase();
  if (!sha256 || !Number.isSafeInteger(asset.size) || !/^[\w.-]+\.apk$/i.test(asset.name)) return;
  if (sha256 === bundledApk.sha256 && asset.size === bundledApk.size) return bundledApk;
  backupDownload.href = mirrors[0] + url.href;
  backupDownload.download = asset.name;
  return {url: url.href, name: asset.name, size: asset.size, sha256};
}

async function downloadVerifiedApk(url, apk, progress) {
  const controller = new AbortController();
  let timeout;
  function resetTimeout() {
    clearTimeout(timeout);
    timeout = setTimeout(() => controller.abort(), 15000);
  }
  resetTimeout();
  try {
    const response = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal
    });
    if (!response.ok || !response.body || response.headers.get("content-type")?.includes("text/html")) {
      throw new Error("APK unavailable");
    }

    const reader = response.body.getReader();
    const bytes = new Uint8Array(apk.size);
    let received = 0;
    let lastPercent = 0;
    while (true) {
      resetTimeout();
      const {done, value} = await reader.read();
      if (done) break;
      if (received + value.length > apk.size) throw new Error("Unexpected APK size");
      bytes.set(value, received);
      received += value.length;
      const percent = Math.floor(received * 100 / apk.size);
      if (percent !== lastPercent) progress(percent);
      lastPercent = percent;
    }
    clearTimeout(timeout);
    if (received !== apk.size) throw new Error("Incomplete APK");
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    if (sha256 !== apk.sha256) throw new Error("APK checksum mismatch");
    return new Blob([bytes], {type: apkType});
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}

// The copy on the website provides a route even when both mirror domains are down.
const latestApk = loadLatestApk().catch(() => null).then(apk => apk ?? bundledApk);
let savedApkUrl;

backupDownload.addEventListener("click", async event => {
  backupTip.textContent = "";
  backupDownload.removeAttribute("aria-describedby");
  if (!window.crypto?.subtle || !window.ReadableStream || savedApkUrl ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (backupDownload.hasAttribute("aria-disabled")) return;
  backupDownload.setAttribute("aria-disabled", "true");
  backupStatus.textContent = "";
  backupLabel.textContent = "正在连接…";

  const apk = await latestApk;
  const routes = mirrors.map(mirror => mirror + apk.url);
  if (apk.siteUrl) routes.splice(1, 0, apk.siteUrl);

  try {
    for (const [index, url] of routes.entries()) {
      const line = "线路 " + (index + 1);
      backupLabel.textContent = line + "连接中";
      let file;
      try {
        file = await downloadVerifiedApk(url, apk, percent => {
          backupLabel.textContent = line + " · " + percent + "%";
        });
      } catch (_) {
        continue;
      }
      savedApkUrl = URL.createObjectURL(file);
      backupDownload.href = savedApkUrl;
      backupDownload.download = apk.name;
      backupLabel.textContent = "保存 APK";
      backupStatus.textContent = "已校验。若未开始保存，请点「保存 APK」。";
      backupDownload.click();
      return;
    }
    backupLabel.textContent = "备用下载";
    backupStatus.textContent = "备用线路暂时不可用，请重试或使用主下载。";
  } finally {
    backupDownload.removeAttribute("aria-disabled");
  }
});
