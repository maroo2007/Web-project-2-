// Builds docs/MuseQuest-Technical-Report.pdf from docs/report/report.html.
// The architecture and ER diagrams are taken from README.md and docs/ERD.md, so the
// report always shows the same diagrams as the docs. Usage: npm run report
// Optional: REPORT_TEAM, REPORT_REPO, REPORT_SITE, REPORT_API override the cover details.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(root, p), 'utf8');
const mermaidBlock = (md) => md.match(/```mermaid\n([\s\S]*?)```/)[1];
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const fill = {
  ARCH: escape(mermaidBlock(read('README.md'))),
  // the report shows tables and relationships only; columns are in docs/ERD.md
  ERD: escape(mermaidBlock(read('docs/ERD.md')).replace(/ *\{\n[\s\S]*?\n\s*\}/g, '')),
  TEAM: process.env.REPORT_TEAM ?? 'Marwan, Sherif, Haneen, Salma',
  REPO: process.env.REPORT_REPO ?? 'https://github.com/maroo2007/Web-project-2-',
  SITE: process.env.REPORT_SITE ?? 'https://musequest-app.vercel.app',
  API: process.env.REPORT_API ?? 'https://musequest-api.onrender.com (health: /api/health, docs: /api/docs)',
  DATE: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
};
const html = read('docs/report/report.html').replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k] ?? '');
const tmp = path.join(root, 'docs/report/.rendered.html');
writeFileSync(tmp, html);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('file:///' + tmp.replace(/\\/g, '/'));
await page.addScriptTag({ url: 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js' });
await page.evaluate(async () => {
  window.mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'strict', er: { useMaxWidth: true }, flowchart: { useMaxWidth: true } });
  await window.mermaid.run({ querySelector: '.mermaid' });
});
const out = path.join(root, 'docs/MuseQuest-Technical-Report.pdf');
await page.pdf({
  path: out,
  format: 'A4',
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate:
    '<div style="font:8px Segoe UI,sans-serif;color:#7a6a5a;width:100%;padding:0 17mm;display:flex;justify-content:space-between"><span>MuseQuest · Technical report</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
  margin: { top: '18mm', bottom: '20mm', left: '17mm', right: '17mm' },
});
await browser.close();
console.log('Wrote', path.relative(root, out));
