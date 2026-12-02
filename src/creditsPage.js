/**
 * The "Sources and credits" page (credits.html), rendered to static HTML at
 * build time from the data files, like the text timeline.
 */
import { html, out } from './html.js';
import { sourceItem } from './textTimeline.js';

const SOFTWARE = [
  { name: 'three.js', url: 'https://threejs.org/', what: '3D rendering', license: 'MIT' },
  { name: 'camera-controls', url: 'https://github.com/yomotsu/camera-controls', what: 'camera movement', license: 'MIT' },
  { name: 'three-mesh-bvh', url: 'https://github.com/gkjohnson/three-mesh-bvh', what: 'fast picking and line-of-sight checks', license: 'MIT' },
  { name: 'Vite', url: 'https://vite.dev/', what: 'build tool', license: 'MIT' },
  { name: 'Sass', url: 'https://sass-lang.com/', what: 'stylesheets', license: 'MIT' },
];
const FONTS = [
  { name: 'Inter', by: 'Rasmus Andersson', url: 'https://fonts.google.com/specimen/Inter' },
  { name: 'Fraunces', by: 'Undercase Type', url: 'https://fonts.google.com/specimen/Fraunces' },
];

/**
 * @param data  { sources, landmarks, climbers, tracks }
 * @param opts  { issuesUrl } — where to report corrections (optional)
 * @returns HTML for the page's <main> content
 */
export function renderCredits(data, { issuesUrl } = {}) {
  const consulted = data.sources.filter((s) => s.consulted && s.type !== 'data');
  const toCheck = data.sources.filter((s) => !s.consulted);
  const terrain = data.sources.find((s) => s.id === 'copernicus-dem');
  const photos = data.landmarks.filter((l) => l.photo);
  const tracked = data.tracks.tracks.length;
  const untracked = data.climbers.length - tracked;

  const section = (id, kicker, title, body) => html`
    <section class="tp-chapter" id="${id}" aria-labelledby="${id}-title">
      <header class="tp-chapter__head">
        <p class="tp-kicker">${kicker}</p>
        <h2 id="${id}-title">${title}</h2>
      </header>
      ${body}
    </section>`;

  const method = section(
    'method',
    'Method',
    'How this account was made',
    html`
      <ul class="tp-points">
        <li><strong>The story</strong> is paraphrased in our own words from the published accounts listed below. The few short quotations are attributed. Where the accounts disagree, the map and the text timeline say so in a "Where accounts differ" note instead of choosing one version silently.</li>
        <li><strong>Times</strong> are Nepal time (UTC+5:45) and approximate, as the accounts themselves stress. They are shown as "about" unless a source gives the exact minute.</li>
        <li><strong>Places</strong>: camps and landmarks are placed from published coordinates and the terrain model. Each place card says how its position was found and lists every published altitude.</li>
        <li><strong>Movements</strong>: the paths of ${tracked} people are reconstructed from the times and places in the accounts and filled in along the South Col route. Each point is marked as documented, estimated or reconstructed; reconstructed stretches are drawn dotted. The other ${untracked} people, mostly climbing Sherpas whose movements on 10–11 May are not documented in these sources, are listed with their stories but not placed on the mountain.</li>
        <li><strong>Ages</strong> are as recorded in 1996 unless a published birth date says otherwise, which is noted.</li>
        <li><strong>Fact-checking</strong>: the data was checked against the sources marked as consulted, most recently in December 2026. Some newer sources were read only through search-engine excerpts, which their entries say. The books listed last have not yet been checked directly.</li>
        <li><strong>Respect</strong>: this is about the deaths of real people. There are no photographs of the people involved, and the text describes what happened plainly.</li>
      </ul>`,
  );

  const sources = section(
    'sources',
    'Where this comes from',
    'Sources',
    html`
      <h3 class="tp-subhead">Consulted</h3>
      <ul class="tp-list">${consulted.map(sourceItem)}</ul>
      <h3 class="tp-subhead">Books and films cited by those sources, still to be checked directly</h3>
      <ul class="tp-list">${toCheck.map(sourceItem)}</ul>`,
  );

  const photoList = section(
    'photographs',
    'Place photographs',
    'Photographs',
    html`
      <p>The place cards use freely licensed photographs from Wikimedia Commons, resized for the web. None show the people in this story.</p>
      <ul class="tp-photos">
        ${photos.map(
          (l) => html`
            <li class="tp-photo">
              <img src="/${l.photo.src}" alt="" width="${l.photo.width}" height="${l.photo.height}" loading="lazy" decoding="async" />
              <div>
                <p class="tp-photo__place">${l.name}</p>
                <p class="tp-photo__caption">${l.photo.caption}</p>
                <p class="tp-photo__credit">
                  <a href="${l.photo.source}">${l.photo.author}</a> · <a href="${l.photo.licenseUrl}">${l.photo.license}</a>, via Wikimedia Commons
                </p>
              </div>
            </li>`,
        )}
      </ul>`,
  );

  const terrainSection = section(
    'terrain',
    'Elevation data',
    'Terrain',
    html`
      <p>
        The mountain is built from the <a href="${terrain?.url}">Copernicus GLO-30 Digital Elevation Model</a>:
        © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA.
      </p>
      <p>
        For this map it was resampled to a grid of about 18 m. Thirty-metre models round off sharp summits, so each summit was raised
        smoothly to its published height (Everest by about 110 m); valleys, cols and the route below are left as measured.
      </p>`,
  );

  const software = section(
    'software',
    'Made with',
    'Software and fonts',
    html`
      <ul class="tp-list">
        ${SOFTWARE.map((s) => html`<li><a href="${s.url}">${s.name}</a>, ${s.what} (${s.license} licence)</li>`)}
        ${FONTS.map((f) => html`<li><a href="${f.url}">${f.name}</a> typeface by ${f.by} (SIL Open Font License 1.1), served by Google Fonts</li>`)}
      </ul>`,
  );

  const corrections = issuesUrl
    ? section(
        'corrections',
        'Corrections',
        'Spotted a mistake?',
        html`<p>Corrections and better sources are welcome. Please <a href="${issuesUrl}">report them on GitHub</a>, with the source if you can.</p>`,
      )
    : null;

  const toc = html`
    <ul class="tp-toc__list">
      <li><a href="#method">How this account was made</a></li>
      <li><a href="#sources">Sources</a></li>
      <li><a href="#photographs">Photographs</a></li>
      <li><a href="#terrain">Terrain</a></li>
      <li><a href="#software">Software and fonts</a></li>
      ${corrections ? html`<li><a href="#corrections">Corrections</a></li>` : null}
    </ul>`;

  return { toc: out(toc), main: out([method, sources, photoList, terrainSection, software, corrections]) };
}
