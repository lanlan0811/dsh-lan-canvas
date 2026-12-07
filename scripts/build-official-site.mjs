#!/usr/bin/env node
/**
 * 构建官网：把 official-website/ 复制成 dist-site/，并按 GitHub Releases 重写更新日志与版本号。
 *
 * 数据来源（合并，API 优先）：
 *   1. GitHub Releases API（需要 GITHUB_TOKEN；CI 里由 workflow 提供）
 *   2. 仓库 release/release-<版本>.md（离线可用，也是 release.yml 的发布说明来源）
 *
 * 产物里不含任何运行时外链：发布数据在构建期就写进 HTML。
 * 没有可用数据或缺少生成标记时直接失败，避免把坏页面发上线。
 */

import fs from 'node:fs';
import path from 'node:path';

const SITE_DIR = 'official-website';
const OUT_DIR = 'dist-site';
const DETAIL_COUNT = 6;
const OLDER_COUNT = 18;
const MAX_BULLETS = 6;

const REPO = process.env.GITHUB_REPOSITORY || 'lanlan0811/dsh-lan-canvas';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

const htmlEscape = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 只支持发布说明里实际用到的行内语法：**加粗**、`代码`、[文字](链接)。 */
function inline(text) {
  return htmlEscape(text)
    .replace(/`([^`]+)`/g, '<span class="mono">$1</span>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function plain(text) {
  return String(text)
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseBody(body) {
  const lines = String(body).split(/\r?\n/);
  let date = '';
  let section = '';
  let inFence = false;
  const summary = [];
  const bullets = [];
  let summaryDone = false;

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    const trimmed = line.trim();

    if (/^```/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    if (!trimmed) {
      if (summary.length) summaryDone = true;
      continue;
    }
    if (/^#\s/.test(trimmed)) continue;
    if (trimmed.startsWith('>')) {
      const match = trimmed.match(/(\d{4}-\d{2}-\d{2})/);
      if (match && !date) date = match[1];
      continue;
    }
    if (/^#{2,}\s/.test(trimmed)) {
      section = trimmed.replace(/^#{2,}\s*/, '');
      continue;
    }
    if (section.includes('验收')) continue;
    if (trimmed.startsWith('|')) continue;

    if (/^[-*]\s+/.test(trimmed)) {
      bullets.push(trimmed.replace(/^[-*]\s+/, ''));
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) continue;
    if (!summaryDone) summary.push(trimmed);
  }

  return { date, summary: summary.join(''), bullets };
}

function parseTag(tag) {
  const match = String(tag).match(/(\d+)\.(\d+)\.(\d+)/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : [0, 0, 0];
}

function compareReleases(a, b) {
  const pa = parseTag(a.tag);
  const pb = parseTag(b.tag);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pb[i] - pa[i];
  }
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return 0;
}

async function fromApi() {
  if (!TOKEN) return [];
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100`, {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'dsh-official-site-build',
      },
    });
    if (!res.ok) {
      console.warn(`[site] Releases API ${res.status}，改用本地 release/ 目录`);
      return [];
    }
    const data = await res.json();
    return data
      .filter((item) => !item.draft && item.tag_name)
      .map((item) => ({
        tag: item.tag_name,
        date: String(item.published_at || '').slice(0, 10),
        body: item.body || '',
        source: 'api',
      }));
  } catch (error) {
    console.warn(`[site] Releases API 不可用（${error.message}），改用本地 release/ 目录`);
    return [];
  }
}

function fromLocal() {
  const dir = 'release';
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => /^release-.+\.md$/.test(name))
    .map((name) => {
      const version = name.replace(/^release-/, '').replace(/\.md$/, '');
      const body = fs.readFileSync(path.join(dir, name), 'utf8');
      return { tag: `v${version}`, date: '', body, source: 'local' };
    });
}

async function loadReleases() {
  const [api, local] = [await fromApi(), fromLocal()];
  const merged = new Map();

  for (const item of local) {
    const parsed = parseBody(item.body);
    merged.set(item.tag, { ...item, ...parsed });
  }
  for (const item of api) {
    const parsed = parseBody(item.body);
    merged.set(item.tag, { ...item, ...parsed });
  }

  const list = [...merged.values()]
    .map((item) => ({
      ...item,
      tag: item.tag.startsWith('v') ? item.tag : `v${item.tag}`,
      date: item.date || '—',
      summary: item.summary || plain(item.bullets[0] || ''),
    }))
    .sort(compareReleases);

  if (!list.length) throw new Error('没有找到任何发布数据：API 与 release/ 目录都是空的');
  return list;
}

function renderRelease(item, isLatest) {
  const bullets = item.bullets.slice(0, MAX_BULLETS);
  const badge = isLatest ? '\n            <span class="ts-badge ts-badge--info">最新</span>' : '';
  const list = bullets.length
    ? `\n          <ul class="release__list">\n${bullets.map((b) => `            <li>${inline(b)}</li>`).join('\n')}\n          </ul>`
    : '';
  return `        <article class="release">
          <div class="release__head">
            <span class="release__ver">${htmlEscape(item.tag)}</span>
            <span class="release__date">${htmlEscape(item.date)}</span>${badge}
          </div>
          <p class="release__summary">${inline(item.summary)}</p>${list}
        </article>`;
}

function renderOlder(rest, total) {
  const rows = rest
    .slice(0, OLDER_COUNT)
    .map((item) => {
      const text = plain(item.summary).slice(0, 58);
      const short = text.length === 58 ? `${text}…` : text;
      return `          <div class="older__row"><span class="v">${htmlEscape(item.tag)}</span><span class="d">${htmlEscape(item.date)}</span><span class="t">${htmlEscape(short)}</span></div>`;
    })
    .join('\n');

  const remaining = Math.max(0, rest.length - OLDER_COUNT);
  const tail = remaining
    ? `更早的 ${remaining} 个版本`
    : `${htmlEscape(rest[rest.length - 1]?.tag || '')} 及更早版本`;
  const note = `0.1.0 起的逐条记录与每个版本的验收表，见 GitHub Release 与仓库 <span class="mono">release/</span> 目录，目前共 ${total} 份发布说明${remaining ? `（此处仅列最新 ${OLDER_COUNT} 条）` : ''}。${tail} 请到 GitHub 查看。`;

  return `        <div class="older__list">
${rows || '          <div class="older__row"><span class="t">暂无</span></div>'}
        </div>
        <p class="muted" style="margin-top: var(--ts-space-5); font-size: var(--ts-fs-sm); line-height: var(--ts-lh-relaxed);">${note}</p>`;
}

function replaceBlock(html, name, content) {
  const pattern = new RegExp(`(<!--AUTO:${name}:START-->)[\\s\\S]*?(<!--AUTO:${name}:END-->)`);
  if (!pattern.test(html)) throw new Error(`缺少生成标记 AUTO:${name}（检查 ${SITE_DIR}/changelog.html）`);
  return html.replace(pattern, (_match, start, end) => `${start}\n${content}\n        ${end}`);
}

function patchVersions(html, latestTag) {
  const version = latestTag.replace(/^v/, '');
  const tarball = `dsh-lan-canvas-${version}.tgz`;
  const assetUrl = `https://github.com/${REPO}/releases/download/${latestTag}/${tarball}`;

  html = html.replace(/(<(\w+)[^>]*\sdata-site-version[^>]*>)[\s\S]*?(<\/\2>)/g, `$1v${version}$3`);
  html = html.replace(/(<(\w+)[^>]*\sdata-site-version-short[^>]*>)[\s\S]*?(<\/\2>)/g, `$1${version}$3`);
  html = html.replace(/(<(\w+)[^>]*\sdata-site-tarball[^>]*>)[\s\S]*?(<\/\2>)/g, `$1${tarball}$3`);
  html = html.replace(/<(\w+)([^>]*\sdata-site-tarball-url[^>]*)>/g, (match, tag, attrs) => {
    const cleaned = attrs.replace(/\sdata-copy="[^"]*"/g, '');
    return `<${tag}${cleaned} data-copy="${assetUrl}">`;
  });
  html = html.replace(/\sdata-tarball="[^"]*"/g, '');
  html = html.replace(/data-installer\b/g, `data-installer data-tarball="${tarball}"`);
  return html;
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (entry.name === 'README.md') continue;
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

async function main() {
  const releases = await loadReleases();
  const latest = releases[0];
  const detail = releases.slice(0, DETAIL_COUNT);
  const rest = releases.slice(DETAIL_COUNT);

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  copyDir(SITE_DIR, OUT_DIR);

  const changelogPath = path.join(OUT_DIR, 'changelog.html');
  let changelog = fs.readFileSync(changelogPath, 'utf8');
  changelog = replaceBlock(changelog, 'RELEASES', detail.map((item, index) => renderRelease(item, index === 0)).join('\n'));
  changelog = replaceBlock(changelog, 'OLDER', renderOlder(rest, releases.length));
  // 生成标记只服务于构建，产物里去掉，保持 HTML 干净。
  changelog = changelog.replace(/[ \t]*<!--AUTO:[A-Z]+:(START|END)-->[ \t]*\n?/g, '');
  fs.writeFileSync(changelogPath, changelog);

  for (const name of ['index.html', 'install.html', 'changelog.html']) {
    const file = path.join(OUT_DIR, name);
    fs.writeFileSync(file, patchVersions(fs.readFileSync(file, 'utf8'), latest.tag));
  }

  const sources = releases.filter((item) => item.source === 'api').length;
  console.log(
    `[site] 版本 ${latest.tag} · 共 ${releases.length} 份发布说明（API ${sources} / 本地 ${releases.length - sources}）` +
      ` · 详情 ${detail.length} 条 + 归档 ${Math.min(rest.length, OLDER_COUNT)} 条 → ${OUT_DIR}/`
  );
}

main().catch((error) => {
  console.error(`[site] 构建失败：${error.message}`);
  process.exit(1);
});
