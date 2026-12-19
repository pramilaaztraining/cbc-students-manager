// src/assets/images/eventsManifest.js

const IMAGE_EXT_RX = /\.(png|jpe?g|webp|gif)$/i;

function resolveAssetUrl(asset) {
  if (!asset) return '';
  if (typeof asset === 'string') return asset;
  if (typeof asset === 'object' && typeof asset.default === 'string') {
    return asset.default;
  }
  return '';
}

function resolveBucketKey(folderName, fileName) {
  const hay = `${folderName} ${fileName}`.toLowerCase();
  if (/bangalore|bengaluru|blr/.test(hay)) {
    return 'pre-christmas-bangalore-2026';
  }
  if (/hyderabad|hyd|secunderabad/.test(hay)) {
    return 'pre-christmas-hyderabad-2026';
  }
  if (/carol|outreach|mission/.test(hay)) {
    return 'christmas-outreach-carols';
  }
  if (/convocation|graduation|portrait/.test(hay)) {
    return 'annual-convocations-portraits';
  }
  return 'pre-christmas-bangalore-2026';
}

const EVENT_DEFINITIONS = [
  {
    id: 'pre-christmas-bangalore-2026',
    subFolderId: 'pre-christmas-bangalore-2026',
    city: 'bangalore',
    badge: 'BANGALORE',
    label: 'Pre-Christmas 2026 – Bangalore',
    heading: 'Pre-Christmas Celebration 2026 – Bangalore',
    description: 'Campus worship, carols, fellowship, and festive portraits.',
    videos: [],
  },
  {
    id: 'pre-christmas-hyderabad-2026',
    subFolderId: 'pre-christmas-hyderabad-2026',
    city: 'hyderabad',
    badge: 'HYDERABAD',
    label: 'Pre-Christmas 2026 – Hyderabad',
    heading: 'Pre-Christmas Celebration 2026 – Hyderabad',
    description:
      'Fellowship gathering, worship, and Christmas celebrations. (Add .jpg/.jpeg stills or YouTube/Drive video links below.)',
    videos: [
      // Example:
      // {
      //   title: 'Pre-Christmas 2026 – Hyderabad Highlights (VID20261214200337)',
      //   src: 'https://www.youtube.com/embed/YOUR_VIDEO_ID',
      // },
    ],
  },
  {
    id: 'christmas-outreach-carols',
    subFolderId: 'christmas-outreach-carols',
    city: 'all',
    badge: 'OUTREACH',
    label: 'Christmas Outreach & Carols',
    heading: 'Christmas Outreach & Carols',
    description: 'Carol singing, village ministry, and community gift drives.',
    videos: [],
  },
  {
    id: 'annual-convocations-portraits',
    subFolderId: 'annual-convocations-portraits',
    city: 'all',
    badge: 'ARCHIVE',
    label: 'Convocations & Highlights',
    heading: 'Annual Convocations & Highlights',
    description: 'Special event highlights separate from Batch-Wise Pictures.',
    videos: [],
  },
];

export function loadDynamicEvents() {
  const buckets = {
    'pre-christmas-bangalore-2026': [],
    'pre-christmas-hyderabad-2026': [],
    'christmas-outreach-carols': [],
    'annual-convocations-portraits': [],
  };

  let ctx = null;
  try {
    ctx = require.context('./EventImages', true, /\.(png|jpe?g|webp|gif)$/i);
  } catch {
    ctx = null;
  }

  if (ctx) {
    ctx.keys().forEach((key) => {
      if (!IMAGE_EXT_RX.test(key)) return;
      const match = key.match(/^\.\/([^/]+)\/(.+)$/);
      const folderName = match ? match[1] : '';
      const fileName = match ? match[2] : key;
      const src = resolveAssetUrl(ctx(key));
      if (!src) return;
      buckets[resolveBucketKey(folderName, fileName)].push({ fileName, src });
    });
  }

  return EVENT_DEFINITIONS.map((def) => {
    const sorted = buckets[def.id].sort((a, b) =>
      a.fileName.localeCompare(b.fileName, undefined, { numeric: true })
    );
    return {
      ...def,
      images: sorted.map((item) => item.src),
    };
  });
}

export const dynamicEvents = loadDynamicEvents();