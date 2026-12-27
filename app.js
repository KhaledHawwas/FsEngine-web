const REPO = "KhaledHawwas/FsEngine";
const DEFAULT_TAG = "v1.0.0";

const FALLBACK_SIZES_MB = {
  "FsEngine-win-x64.zip": 66.8,
  "FsEngine-win-x64-net10.zip": 6.7,
  "PdfPlugin.zip": 1.73,
  "ArchivePlugin.zip": 0.38,
  "MediaPlugin.zip": 0.50
};

let releaseTag = DEFAULT_TAG;
let assetMap = {}; // filename -> { url, sizeBytes }
let shaMap = {};   // filename -> sha256

function formatMb(bytesOrMb, isBytes = false) {
  const mb = isBytes ? bytesOrMb / (1024 * 1024) : bytesOrMb;
  return mb < 1 ? `${mb.toFixed(2)} MB` : `${mb.toFixed(1)} MB`;
}

function getAssetUrl(filename) {
  if (assetMap[filename]?.url) return assetMap[filename].url;
  return `https://github.com/${REPO}/releases/download/${releaseTag}/${filename}`;
}

function getAssetMb(filename) {
  if (assetMap[filename]?.sizeBytes) return assetMap[filename].sizeBytes / (1024 * 1024);
  return FALLBACK_SIZES_MB[filename] ?? 1.0;
}

function updateUI() {
  const coreMode = document.querySelector('input[name="core"]:checked')?.value || "standalone";
  const coreFile = coreMode === "net10" ? "FsEngine-win-x64-net10.zip" : "FsEngine-win-x64.zip";
  const plugins = Array.from(document.querySelectorAll(".plugin-cb:checked")).map(cb => cb.value);

  // Update individual size tags
  const standaloneTag = document.getElementById("size-standalone");
  const net10Tag = document.getElementById("size-net10");
  if (standaloneTag) standaloneTag.textContent = formatMb(getAssetMb("FsEngine-win-x64.zip"));
  if (net10Tag) net10Tag.textContent = formatMb(getAssetMb("FsEngine-win-x64-net10.zip"));
  ["PdfPlugin.zip", "ArchivePlugin.zip", "MediaPlugin.zip"].forEach(p => {
    const el = document.getElementById(`size-${p}`);
    if (el) el.textContent = formatMb(getAssetMb(p));
  });

  // Total size
  let totalMb = getAssetMb(coreFile);
  plugins.forEach(p => totalMb += getAssetMb(p));
  document.getElementById("total-size").textContent = formatMb(totalMb);
  document.getElementById("release-tag").textContent = releaseTag;

  // Direct download chips
  const linksEl = document.getElementById("direct-links");
  const allFiles = [coreFile, ...plugins];
  linksEl.innerHTML = allFiles.map(f => `
    <a class="dl-chip" href="${getAssetUrl(f)}" target="_blank" rel="noreferrer">
      ⬇ ${f} <span>${formatMb(getAssetMb(f))}</span>
    </a>
  `).join("");

  // PowerShell install script
  const lines = [
    `$dir = "$env:LOCALAPPDATA\\FsEngine\\bin"`,
    `New-Item -ItemType Directory -Force $dir | Out-Null`,
    `Invoke-WebRequest "${getAssetUrl(coreFile)}" -OutFile "$dir\\core.zip"`,
    `Expand-Archive "$dir\\core.zip" $dir -Force; Remove-Item "$dir\\core.zip"`
  ];

  if (plugins.length > 0) {
    lines.push(`# Start fs-daemon.exe (as Admin for NTFS indexing), then install plugins:`);
    plugins.forEach(p => {
      const sha = shaMap[p];
      const shaFlag = sha ? ` --sha256 ${sha}` : "";
      lines.push(`& "$dir\\fs.exe" plugin install "${getAssetUrl(p)}"${shaFlag}`);
    });
  } else {
    lines.push(`# Start "$dir\\fs-daemon.exe" (as Admin), then run "$dir\\fs.exe guide"`);
  }

  document.getElementById("install-script").textContent = lines.join("\n");
}

async function fetchLatestRelease() {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`);
    if (!res.ok) return;
    const data = await res.json();
    if (data.tag_name) {
      releaseTag = data.tag_name;
      document.getElementById("release-badge").textContent = `Latest ${releaseTag} · Windows x64 · Open Source (MIT)`;
    }
    if (Array.isArray(data.assets)) {
      for (const a of data.assets) {
        assetMap[a.name] = { url: a.browser_download_url, sizeBytes: a.size };
      }
      // Try fetching SHA256SUMS.txt if present
      const sumsAsset = data.assets.find(a => a.name === "SHA256SUMS.txt");
      if (sumsAsset) {
        try {
          const sumRes = await fetch(sumsAsset.browser_download_url);
          if (sumRes.ok) {
            const text = await sumRes.text();
            for (const line of text.split(/\r?\n/)) {
              const m = line.trim().match(/^([a-fA-F0-9]{64})\s+(.+)$/);
              if (m) shaMap[m[2].trim()] = m[1].toLowerCase();
            }
          }
        } catch { /* CORS on release download redirect is fine; fallback omits --sha256 */ }
      }
    }
  } catch {
    // Offline or no release published yet; fallback values remain active
  } finally {
    updateUI();
  }
}

document.querySelectorAll('input[name="core"], .plugin-cb').forEach(el => {
  el.addEventListener("change", updateUI);
});

document.getElementById("copy-script-btn").addEventListener("click", async () => {
  const text = document.getElementById("install-script").textContent;
  await navigator.clipboard.writeText(text);
  const btn = document.getElementById("copy-script-btn");
  btn.textContent = "Copied!";
  setTimeout(() => { btn.textContent = "Copy"; }, 1600);
});

updateUI();
fetchLatestRelease();
