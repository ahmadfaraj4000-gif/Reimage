import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { parse } from 'parse5';

// Keep the source images and gallery originals. Only the built HTML gets display-sized previews.
export async function optimizePublicImages(dist) {
  const assets = path.join(dist, 'assets');
  const previews = path.join(assets, 'previews');
  const logo = path.join(assets, 'reimage-logo-2026-transparent.png');
  for (const file of [logo, path.join(dist, 'logo.png')]) {
    const bytes = await sharp(file).resize({width: 512, height: 512, fit: 'inside', withoutEnlargement: true})
      .png({palette: true, quality: 95}).toBuffer();
    await fs.writeFile(file, bytes);
  }
  await fs.mkdir(previews, { recursive: true });
  const variants = new Map();

  async function sources(file) {
    if (variants.has(file)) return variants.get(file);
    const stat = await fs.stat(file).catch(() => null);
    const candidates = [];
    if (stat?.size >= 90000 && file !== logo) {
      const { width } = await sharp(file).metadata();
      const relative = path.relative(dist, file);
      const widths = [...new Set([560, 960, 1600].map(size => Math.min(size, width)))];
      for (const size of widths) {
        const target = path.join(previews, relative + '.' + size + '.webp');
        await fs.mkdir(path.dirname(target), { recursive: true });
        await sharp(file).resize({ width: size }).webp({ quality: 82 }).toFile(target);
        const src = '/assets/' + path.relative(assets, target).split(path.sep).map(encodeURIComponent).join('/');
        candidates.push({ src, size });
      }
    }
    variants.set(file, candidates);
    return candidates;
  }

  function collect(node, items) {
    if (node.tagName === 'img') items.push(node);
    for (const child of node.childNodes || []) collect(child, items);
  }

  async function optimizePage(filename) {
    let html = await fs.readFile(filename, 'utf8');
    const nodes = [];
    collect(parse(html, { sourceCodeLocationInfo: true }), nodes);
    const edits = [];
    for (const node of nodes) {
      const attr = Object.fromEntries(node.attrs.map(a => [a.name, a.value]));
      if (!attr.src || attr.srcset || attr.id || node.parentNode.tagName === 'picture' ||
          node.parentNode.attrs?.some(a => a.name === 'id' && a.value === 'menu-preview')) continue;
      const url = new URL(attr.src, new URL(path.relative(dist, filename), 'https://reimagebs.com/'));
      if (url.origin !== 'https://reimagebs.com' || !/^\/(?:assets\/.*|[\w-]+)\.(png|jpe?g)$/i.test(url.pathname)) continue;
      const file = path.join(dist, decodeURIComponent(url.pathname));
      const version = url.searchParams.get('v');
      const suffix = version ? '?v=' + encodeURIComponent(version) : '';
      const candidates = await sources(file);
      const srcset = candidates.map(({ src, size }) => src + suffix + ' ' + size + 'w').join(', ');
      let attributes = srcset ? ' srcset="' + srcset + '" sizes="(max-width: 700px) 94vw, (max-width: 1100px) 80vw, 1100px"' : '';
      const inMain = (() => { for (let p = node.parentNode; p; p = p.parentNode) if (p.tagName === 'main') return true; return false; })();
      if (inMain && !attr.loading && !attr.fetchpriority && ['our-work.html', 'index.html', 'products.html'].includes(path.basename(filename)) &&
          !attr.src.includes('clock-in-wall-mount') && file !== logo) attributes += ' loading="lazy"';
      if (attributes) edits.push([node.sourceCodeLocation.startOffset + 4, attributes]);
    }
    for (const [offset, attributes] of edits.reverse()) html = html.slice(0, offset) + attributes + html.slice(offset);
    if (edits.length) await fs.writeFile(filename, html);
  }

  async function walk(dir) {
    for (const item of await fs.readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name);
      if (item.isDirectory()) await walk(file);
      else if (item.name.endsWith('.html')) await optimizePage(file);
    }
  }
  for (const item of await fs.readdir(dist)) if (item.endsWith('.html')) await optimizePage(path.join(dist, item));
  await walk(path.join(dist, 'marketplace'));
}
