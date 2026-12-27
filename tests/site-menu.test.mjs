import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const shared = ['site-menu.css', 'preferences.js', 'site-menu.js']
  .map(name => path.join(root, 'assets', name));

test('all storefront and preview pages use the same menu and preferences', () => {
  for (const asset of shared) assert.ok(fs.statSync(asset).isFile(), asset);
  for (const dir of [root, path.join(root, 'anteprima')]) {
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith('.html') || name === 'termini.html' || name.startsWith('design-qa-')) continue;
      const file = path.join(dir, name);
      const html = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      assert.equal(html.match(/<button\b[^>]*\sdata-menu-open(?=[\s=>])/gi)?.length, 1, file);
      assert.doesNotMatch(html, /\sclass=["'](?:[^"']*\s)?(?:mnav|mn)(?=["'\s])|\sonclick=["'][^"']*\btoggleMenu\s*\(/i, file);

      const assets = [];
      for (const [tag] of html.matchAll(/<(?:link|script)\b[^>]*>/gi)) {
        const url = tag.match(/\s(?:src|href)=["']([^"'?#]+)/i)?.[1];
        if (!url || !/^(?:site-menu\.css|(?:site-menu|home-menu|menu|preferences)\.js)$/.test(path.basename(url))) continue;
        assert.match(tag, url.endsWith('.css') ? /^<link\b[^>]*\srel=["']stylesheet["']/i : /^<script\b/i, file);
        assets.push(path.resolve(dir, url));
      }
      assert.deepEqual(assets, shared, file);
    }
  }
});
