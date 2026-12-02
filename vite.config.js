import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderTextTimeline } from './src/textTimeline.js';
import { renderCredits } from './src/creditsPage.js';
import { TIME_START, TIME_END } from './src/ui/timeline.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const DATA_FILES = ['events', 'chapters', 'climbers', 'teams', 'landmarks', 'sources', 'tracks'];
const ISSUES_URL = 'https://github.com/jugglingjon/everest/issues';

// Pages whose content is rendered from the data files when the site is built.
const PAGES = {
  'timeline.html': { slot: 'text-timeline', render: (data) => renderTextTimeline(data, { rangeStart: TIME_START, rangeEnd: TIME_END }) },
  'credits.html': { slot: 'credits', render: (data) => renderCredits(data, { issuesUrl: ISSUES_URL }) },
};

/**
 * Renders the text pages (text timeline, sources and credits) from the data
 * files as static HTML, so they work without WebGL or JavaScript and print.
 */
function textPages() {
  return {
    name: 'text-pages',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const page = PAGES[ctx.filename.split(/[\\/]/).pop()];
        if (!page) return html;
        const data = Object.fromEntries(
          DATA_FILES.map((f) => [f, JSON.parse(readFileSync(`${root}public/data/${f}.json`, 'utf8'))]),
        );
        const { toc, main } = page.render(data);
        return html.replace(`<!-- ${page.slot}:toc -->`, toc).replace(`<!-- ${page.slot}:main -->`, main);
      },
    },
    // Reload the page in development when the data changes.
    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (file.includes('public/data/') && file.endsWith('.json')) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

export default defineConfig({
  // Relative base so the build works from any sub-path (e.g. GitHub Pages /everest/).
  base: './',
  plugins: [textPages()],
  build: {
    // Safari 15.4 is the oldest with everything the map needs (WebGL 2, <dialog>);
    // newer syntax in three.js (class static blocks) is compiled down for it.
    target: ['es2022', 'safari15.4', 'chrome100', 'firefox100', 'edge100'],
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      input: {
        main: `${root}index.html`,
        timeline: `${root}timeline.html`,
        credits: `${root}credits.html`,
      },
      output: {
        // three.js and its helpers in their own file: it rarely changes, so
        // returning visitors keep it cached when the app is updated.
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules[\\/](three|camera-controls|three-mesh-bvh)[\\/]/ }],
        },
      },
    },
  },
});
