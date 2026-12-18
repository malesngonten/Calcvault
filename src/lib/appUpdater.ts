export const APP_VERSION = '1.0.0';

export const GITHUB_REPO_OWNER = 'malesngonten';
export const GITHUB_REPO_NAME = 'Calcvault';
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}`;

export const VERSION_JSON_URL = `https://raw.githubusercontent.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/main/version.json`;
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`;

const DISMISSED_VERSION_KEY = 'calc_dismissed_update_version_v1';

export interface AppUpdateInfo {
  latestVersion: string;
  currentVersion: string;
  hasUpdate: boolean;
  apkUrl: string;
  releasePageUrl: string;
  notes?: string;
  publishedAt?: string;
  source: 'version-json' | 'github-release';
}

export interface UpdateCheckResult {
  status: 'update-available' | 'up-to-date' | 'not-found' | 'error';
  info?: AppUpdateInfo;
  errorMessage?: string;
}

interface RemoteVersionJson {
  version?: string;
  apkUrl?: string;
  releasePageUrl?: string;
  notes?: string;
  publishedAt?: string;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubLatestRelease {
  tag_name?: string;
  html_url?: string;
  body?: string;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

export function normalizeVersion(version: string): string {
  return version.trim().replace(/^v/i, '');
}

function parseVersionParts(version: string): number[] {
  const clean = normalizeVersion(version).split('-')[0] || '0';
  return clean.split('.').map((part) => {
    const parsed = parseInt(part.replace(/\D/g, ''), 10);
    return Number.isFinite(parsed) ? parsed : 0;
  });
}

export function isNewerVersion(remoteVersion: string, currentVersion = APP_VERSION): boolean {
  const remote = parseVersionParts(remoteVersion);
  const current = parseVersionParts(currentVersion);
  const maxLen = Math.max(remote.length, current.length);

  for (let i = 0; i < maxLen; i += 1) {
    const r = remote[i] ?? 0;
    const c = current[i] ?? 0;
    if (r > c) return true;
    if (r < c) return false;
  }
  return false;
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  // 1. Try raw version.json from main branch (fast, no GitHub API rate limit)
  try {
    const res = await fetchWithTimeout(`${VERSION_JSON_URL}?t=${Date.now()}`);
    if (res.ok) {
      const data = (await res.json()) as RemoteVersionJson;
      if (data.version) {
        const latestVersion = normalizeVersion(data.version);
        const hasUpdate = isNewerVersion(latestVersion, APP_VERSION);
        const releasePageUrl = data.releasePageUrl || `${GITHUB_REPO_URL}/releases/latest`;
        const apkUrl = data.apkUrl || releasePageUrl;
        return {
          status: hasUpdate ? 'update-available' : 'up-to-date',
          info: {
            latestVersion,
            currentVersion: APP_VERSION,
            hasUpdate,
            apkUrl,
            releasePageUrl,
            notes: data.notes?.trim() || undefined,
            publishedAt: data.publishedAt,
            source: 'version-json',
          },
        };
      }
    }
  } catch {
    // Fallback to GitHub Releases API below
  }

  // 2. Fallback: GitHub Releases latest API
  try {
    const res = await fetchWithTimeout(GITHUB_LATEST_RELEASE_API);
    if (res.status === 404) {
      return { status: 'not-found' };
    }
    if (!res.ok) {
      return {
        status: 'error',
        errorMessage: `Server mengembalikan status ${res.status}`,
      };
    }

    const release = (await res.json()) as GitHubLatestRelease;
    if (!release.tag_name) {
      return { status: 'not-found' };
    }

    const latestVersion = normalizeVersion(release.tag_name);
    const hasUpdate = isNewerVersion(latestVersion, APP_VERSION);
    const apkAsset = release.assets?.find((a) =>
      a.name?.toLowerCase().endsWith('.apk')
    );
    const releasePageUrl = release.html_url || `${GITHUB_REPO_URL}/releases/latest`;
    const apkUrl = apkAsset?.browser_download_url || releasePageUrl;

    return {
      status: hasUpdate ? 'update-available' : 'up-to-date',
      info: {
        latestVersion,
        currentVersion: APP_VERSION,
        hasUpdate,
        apkUrl,
        releasePageUrl,
        notes: release.body?.trim() || undefined,
        publishedAt: release.published_at,
        source: 'github-release',
      },
    };
  } catch {
    return {
      status: 'error',
      errorMessage: 'Tidak dapat terhubung ke GitHub. Periksa koneksi internet Anda.',
    };
  }
}

export function getDismissedUpdateVersion(): string | null {
  try {
    return localStorage.getItem(DISMISSED_VERSION_KEY);
  } catch {
    return null;
  }
}

export function setDismissedUpdateVersion(version: string): void {
  try {
    localStorage.setItem(DISMISSED_VERSION_KEY, normalizeVersion(version));
  } catch {
    // ignore
  }
}
