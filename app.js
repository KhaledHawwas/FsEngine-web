const REPO = "KhaledHawwas/FsEngine";
const DEFAULT_TAG = "v1.0.0";

const FALLBACK_SIZES_MB = {
  "FsEngine-win-x64.zip": 66.8,
  "FsEngine-win-x64-net10.zip": 6.7
};

let releaseTag = DEFAULT_TAG;
let assetMap = {};

function formatMb(mb) {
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

  document.getElementById("size-standalone").textContent = formatMb(getAssetMb("FsEngine-win-x64.zip"));
  document.getElementById("size-net10").textContent = formatMb(getAssetMb("FsEngine-win-x64-net10.zip"));
  document.getElementById("total-size").textContent = formatMb(getAssetMb(coreFile));
  document.getElementById("release-tag").textContent = releaseTag;

  const linksEl = document.getElementById("direct-links");
  linksEl.innerHTML = `
    <a class="dl-chip" href="${getAssetUrl(coreFile)}" target="_blank" rel="noreferrer">
      ⬇ Download ${coreFile} <span>${formatMb(getAssetMb(coreFile))}</span>
    </a>
  `;

  const folderName = coreFile.replace(/\.zip$/i, "");
  const promptEl = document.getElementById("ai-prompt");
  if (promptEl) {
    promptEl.textContent = [
      `You have a local file engine at "%USERPROFILE%\\Downloads\\${folderName}\\fs.exe".`,
      `First run \`fs.exe guide\` to learn how it works and all available commands.`
    ].join("\n");
  }

  const lines = [
    `$dir = "$env:LOCALAPPDATA\\FsEngine\\bin"`,
    `New-Item -ItemType Directory -Force $dir | Out-Null`,
    `Invoke-WebRequest "${getAssetUrl(coreFile)}" -OutFile "$dir\\core.zip"`,
    `Expand-Archive "$dir\\core.zip" $dir -Force; Remove-Item "$dir\\core.zip"`,
    `# Run "$dir\\fs-daemon.exe" as Administrator, then give your AI the prompt below`
  ];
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
    }
  } catch {
    // Fallback values remain active
  } finally {
    updateUI();
  }
}

function wireCopy(btnId, sourceId, defaultText) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.addEventListener("click", async () => {
    const text = document.getElementById(sourceId).textContent;
    await navigator.clipboard.writeText(text);
    btn.textContent = "Copied!";
    setTimeout(() => { btn.textContent = defaultText; }, 1600);
  });
}

document.querySelectorAll('input[name="core"]').forEach(el => {
  el.addEventListener("change", updateUI);
});

wireCopy("copy-script-btn", "install-script", "Copy");
wireCopy("copy-prompt-btn", "ai-prompt", "Copy Prompt");
wireCopy("copy-check-btn", "dotnet-check-cmd", "Copy");

updateUI();
fetchLatestRelease();
