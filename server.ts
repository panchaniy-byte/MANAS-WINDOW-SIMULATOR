import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const OWNER_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
const REPO_RE = /^[a-zA-Z0-9._-]{1,100}$/;
const BRANCH_RE = /^[a-zA-Z0-9._\/-]{1,120}$/;
const SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

interface GitHubTarget {
  owner: string;
  repo: string;
  filePath: string;
  branch: string;
}

function validateGitHubTarget(raw: {
  owner?: unknown;
  repo?: unknown;
  filePath?: unknown;
  branch?: unknown;
}): { ok: true; target: GitHubTarget } | { ok: false; error: string } {
  const owner = typeof raw.owner === 'string' ? raw.owner.trim() : '';
  const repo = typeof raw.repo === 'string' ? raw.repo.trim() : '';
  const branch =
    typeof raw.branch === 'string' && raw.branch.trim()
      ? raw.branch.trim()
      : 'main';
  const filePath =
    typeof raw.filePath === 'string' && raw.filePath.trim()
      ? raw.filePath.trim().replace(/^\/+/, '')
      : 'MANAS_Window_Settings_Backup.json';

  if (!OWNER_RE.test(owner)) {
    return { ok: false, error: 'Invalid GitHub username.' };
  }
  if (!REPO_RE.test(repo) || repo === '.' || repo === '..') {
    return { ok: false, error: 'Invalid GitHub repository name.' };
  }
  if (
    !BRANCH_RE.test(branch) ||
    branch.includes('..') ||
    branch.startsWith('/') ||
    branch.endsWith('/')
  ) {
    return { ok: false, error: 'Invalid GitHub branch name.' };
  }
  const segments = filePath.split('/');
  if (
    segments.length === 0 ||
    segments.some((seg) => !seg || seg === '.' || seg === '..' || !SEGMENT_RE.test(seg)) ||
    !filePath.toLowerCase().endsWith('.json')
  ) {
    return {
      ok: false,
      error: 'Backup file path must be a valid relative .json path.',
    };
  }

  return { ok: true, target: { owner, repo, filePath, branch } };
}

function encodeRepoPath(filePath: string): string {
  return filePath
    .split('/')
    .map((s) => encodeURIComponent(s))
    .join('/');
}

function sanitizeSettingsBackup(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  if (obj.app !== 'MANAS_WINDOW_SETTINGS' || obj.version !== 1) {
    return null;
  }
  if (!Array.isArray(obj.systems) || obj.systems.length === 0) {
    return null;
  }
  if (!Array.isArray(obj.componentTypes) || obj.componentTypes.length === 0) {
    return null;
  }
  const ms = obj.measurementSettings as Record<string, unknown> | undefined;
  if (
    !ms ||
    (ms.mode !== 'inch_dora' && ms.mode !== 'point') ||
    (ms.pointPrecision !== 'auto' &&
      ms.pointPrecision !== 'fixed2' &&
      ms.pointPrecision !== 'fixed3')
  ) {
    return null;
  }
  if (obj.language !== 'en' && obj.language !== 'gu') {
    return null;
  }

  // Whitelist strictly application settings only — never projects, windows, or history
  return {
    app: 'MANAS_WINDOW_SETTINGS',
    version: 1,
    exportedAt:
      typeof obj.exportedAt === 'number' && Number.isFinite(obj.exportedAt)
        ? obj.exportedAt
        : Date.now(),
    systems: obj.systems,
    componentTypes: obj.componentTypes,
    measurementSettings: {
      mode: ms.mode,
      pointPrecision: ms.pointPrecision,
    },
    language: obj.language,
  };
}

function buildGitHubHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'MANAS-Window-Simulator',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/github/status', (_req, res) => {
    const tokenConfigured = Boolean(process.env.GITHUB_PAT?.trim());
    res.json({ tokenConfigured });
  });

  app.get('/api/github/settings', async (req, res) => {
    const check = validateGitHubTarget({
      owner: req.query.owner,
      repo: req.query.repo,
      filePath: req.query.path,
      branch: req.query.branch,
    });
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    const { owner, repo, filePath, branch } = check.target;
    const token = process.env.GITHUB_PAT?.trim() || undefined;
    const encodedPath = encodeRepoPath(filePath);
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`;

    try {
      const ghRes = await fetch(apiUrl, {
        headers: buildGitHubHeaders(token),
      });

      if (ghRes.status === 401 || ghRes.status === 403) {
        res.status(ghRes.status).json({
          error:
            'GitHub authentication or rate-limit error. Verify GITHUB_PAT on the server.',
        });
        return;
      }

      if (ghRes.status === 404) {
        res.status(404).json({
          error: token
            ? 'Backup file, branch, or repository was not found on GitHub.'
            : 'Backup file or repository was not found (if private, configure GITHUB_PAT on the server).',
        });
        return;
      }

      if (!ghRes.ok) {
        res.status(ghRes.status).json({
          error: `GitHub API returned status ${ghRes.status}.`,
        });
        return;
      }

      const ghData = (await ghRes.json()) as {
        content?: string;
        encoding?: string;
        sha?: string;
        html_url?: string;
        download_url?: string;
      };

      if (!ghData.content || ghData.encoding !== 'base64') {
        res.status(422).json({
          error: 'GitHub file response did not contain readable base64 JSON content.',
        });
        return;
      }

      const decodedText = Buffer.from(
        ghData.content.replace(/\n/g, ''),
        'base64'
      ).toString('utf-8');

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(decodedText);
      } catch {
        res.status(422).json({
          error: 'Downloaded GitHub file is not valid JSON.',
        });
        return;
      }

      const sanitized = sanitizeSettingsBackup(parsedJson);
      if (!sanitized) {
        res.status(422).json({
          error:
            'Downloaded file failed MANAS Window Settings backup validation or version check.',
        });
        return;
      }

      res.json({
        ok: true,
        payload: sanitized,
        sha: ghData.sha,
        htmlUrl: ghData.html_url,
        downloadUrl:
          ghData.download_url ||
          `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`,
      });
    } catch {
      res.status(502).json({
        error: 'Unable to reach GitHub API right now. Check internet connectivity.',
      });
    }
  });

  app.post('/api/github/settings', async (req, res) => {
    const token = process.env.GITHUB_PAT?.trim();
    if (!token) {
      res.status(401).json({
        error:
          'Server GITHUB_PAT secret is not configured. Set GITHUB_PAT in AI Studio Secrets or server environment variables.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const check = validateGitHubTarget({
      owner: body.owner,
      repo: body.repo,
      filePath: body.filePath,
      branch: body.branch,
    });
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    const sanitized = sanitizeSettingsBackup(body.payload);
    if (!sanitized) {
      res.status(400).json({
        error:
          'Invalid settings backup payload. Only MANAS Window Settings (version 1) may be pushed.',
      });
      return;
    }

    const { owner, repo, filePath, branch } = check.target;
    const encodedPath = encodeRepoPath(filePath);
    const getUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`;
    const putUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;

    try {
      let existingSha: string | undefined;
      const checkRes = await fetch(getUrl, {
        headers: buildGitHubHeaders(token),
      });

      if (checkRes.status === 401) {
        res.status(401).json({
          error: 'GitHub rejected the server GITHUB_PAT token (401 Unauthorized).',
        });
        return;
      }
      if (checkRes.status === 403) {
        res.status(403).json({
          error:
            'GitHub denied access (403 Forbidden). Ensure GITHUB_PAT has Contents Read & Write permission for this repository.',
        });
        return;
      }
      if (checkRes.ok) {
        const existingData = (await checkRes.json()) as { sha?: string };
        if (typeof existingData.sha === 'string') {
          existingSha = existingData.sha;
        }
      } else if (checkRes.status !== 404) {
        res.status(checkRes.status).json({
          error: `GitHub API returned status ${checkRes.status} while checking existing backup file.`,
        });
        return;
      }

      const contentBase64 = Buffer.from(
        JSON.stringify(sanitized, null, 2),
        'utf-8'
      ).toString('base64');

      const putPayload: Record<string, string> = {
        message: existingSha
          ? 'Update MANAS Window Simulator settings backup'
          : 'Add MANAS Window Simulator settings backup',
        content: contentBase64,
        branch,
      };
      if (existingSha) {
        putPayload.sha = existingSha;
      }

      const putRes = await fetch(putUrl, {
        method: 'PUT',
        headers: {
          ...buildGitHubHeaders(token),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(putPayload),
      });

      if (!putRes.ok) {
        let ghErrMsg = `GitHub API push failed (${putRes.status}).`;
        try {
          const errBody = (await putRes.json()) as { message?: string };
          if (errBody?.message) {
            ghErrMsg = `GitHub API error (${putRes.status}): ${errBody.message}`;
          }
        } catch {
          // ignore
        }
        res.status(putRes.status).json({ error: ghErrMsg });
        return;
      }

      const resultData = (await putRes.json()) as {
        content?: { sha?: string; html_url?: string };
        commit?: { html_url?: string };
      };

      res.json({
        ok: true,
        action: existingSha ? 'updated' : 'created',
        sha: resultData.content?.sha,
        htmlUrl: resultData.content?.html_url,
        commitUrl: resultData.commit?.html_url,
      });
    } catch {
      res.status(502).json({
        error: 'Unable to reach GitHub API. Check internet connectivity.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    const apkFile = path.join(__dirname, 'public', 'manas-window.apk');
    const distHtml = path.join(distDir, 'index.html');

    app.get('/manas-window-standalone.html', (_req, res, next) => {
      if (fs.existsSync(distHtml)) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
        res.sendFile(distHtml);
        return;
      }
      next();
    });

    app.get('/manas-window.apk', (_req, res, next) => {
      if (fs.existsSync(apkFile)) {
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="manas-window.apk"'
        );
        res.sendFile(apkFile);
        return;
      }
      next();
    });

    app.use(express.static(distDir));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(distHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MANAS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
