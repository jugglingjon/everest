import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderTextTimeline } from './src/textTimeline.js';
import { TIME_START, TIME_END } from './src/ui/timeline.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const DATA_FILES = ['events', 'chapters', 'climbers', 'teams', 'landmarks', 'sources', 'tracks'];

/**
 * Renders the text timeline (timeline.html) from the data files as static
 * HTML, so it works without WebGL or JavaScript and can be printed.
 */
function textTimeline() {
  return {
    name: 'text-timeline',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!ctx.filename.endsWith('timeline.html')) return html;
        const data = Object.fromEntries(
          DATA_FILES.map((f) => [f, JSON.parse(readFileSync(`${root}public/data/${f}.json`, 'utf8'))]),
        );
        const { toc, main } = renderTextTimeline(data, { rangeStart: TIME_START, rangeEnd: TIME_END });
        return html.replace('<!-- text-timeline:toc -->', toc).replace('<!-- text-timeline:main -->', main);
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
  plugins: [textTimeline()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      input: {
        main: `${root}index.html`,
        timeline: `${root}timeline.html`,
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
