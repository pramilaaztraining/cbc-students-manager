// src/assets/images/index.js

import ProfStefenSureshPhonepeQr from './ProfStefenSuresh_phonepe-qr.jpg';

function resolveAssetUrl(asset) {
  if (!asset) return '';
  if (typeof asset === 'string') return asset;
  if (typeof asset === 'object' && typeof asset.default === 'string') {
    return asset.default;
  }
  return '';
}

const IMAGE_EXTENSIONS_REGEX = /\.(png|jpe?g|gif|webp)$/i;

const rootImagesContext = require.context(
  './',
  false,
  /\.(png|jpe?g|gif|webp)$/i
);

const leadershipContext = require.context(
  './Leadership',
  false,
  /\.(png|jpe?g|gif|webp)$/i
);

function normalizeKey(str) {
  return str
    .replace(/^\.\//, '')
    .replace(IMAGE_EXTENSIONS_REGEX, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function buildImageMap(ctx) {
  const map = {};
  ctx.keys().forEach((key) => {
    try {
      const resolved = resolveAssetUrl(ctx(key));
      if (resolved) {
        map[normalizeKey(key)] = resolved;
      }
    } catch {
      // Ignore unreadable assets instead of throwing compile/runtime errors
    }
  });
  return map;
}

const rootMap = buildImageMap(rootImagesContext);
const leadershipMap = buildImageMap(leadershipContext);

function findImage(map, ...candidateNames) {
  for (const name of candidateNames) {
    const exact = map[normalizeKey(name)];
    if (exact) return exact;
  }

  const keys = Object.keys(map);
  for (const name of candidateNames) {
    const target = normalizeKey(name);
    const partialKey = keys.find(
      (k) => k.includes(target) || target.includes(k)
    );
    if (partialKey) return map[partialKey];
  }

  return '';
}

const cbcLogo = findImage(rootMap, 'CBC Logo', 'cbc_logo');
const cbcCoursesPoster = findImage(rootMap, 'CBC_Courses', 'cbc_courses');
const heroBannerImage = findImage(
  rootMap,
  'Graduationg_6th_7th_Batch_Oath',
  'Graduating_6th_7th_Batch_Oath',
  'Batch_Oath'
);

const rubenPhoto = findImage(
  leadershipMap,
  'Rev_G_RubenRaviKumar',
  'Rev_G_RubenRavi Kumar',
  'RubenRaviKumar',
  'Ruben'
);
const stephenPhoto = findImage(
  leadershipMap,
  'Prof_StephenSureshBabu',
  'StephenSureshBabu',
  'Stephen'
);
const rajuPhoto = findImage(
  leadershipMap,
  'PProf_ImmanuelRaju',
  'Prof_ImmanuelRaju',
  'Prof_EmmanuelRaju',
  'Raju'
);
const rajaShekarPhoto = findImage(
  leadershipMap,
  'Prof_RajaShekar',
  'Prof_Rajshekar',
  'RajaShekar',
  'Rajshekar'
);

function formatBatchOrdinal(num) {
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}th Batch`;
  switch (num % 10) {
    case 1:
      return `${num}st Batch`;
    case 2:
      return `${num}nd Batch`;
    case 3:
      return `${num}rd Batch`;
    default:
      return `${num}th Batch`;
  }
}

function loadBatchesFromContext(context) {
  const groupedBatches = {};

  context.keys().forEach((key) => {
    const match = key.match(/^\.\/([^/]+)\/(.+)$/);
    if (!match) return;

    const folderName = match[1];
    const fileName = match[2];
    const numMatch = folderName.match(/(\d+)/);
    const batchNumber = numMatch ? parseInt(numMatch[1], 10) : 0;

    if (!groupedBatches[folderName]) {
      const label = batchNumber ? formatBatchOrdinal(batchNumber) : folderName;
      groupedBatches[folderName] = {
        id: folderName,
        batchNumber,
        label,
        heading: `${label} Pictures`,
        items: [],
      };
    }

    groupedBatches[folderName].items.push({
      fileName,
      src: resolveAssetUrl(context(key)),
      isCover: /(^|[^a-z])(00_)?cover([^a-z]|$)/i.test(fileName),
      isPoster: /(poster|banner|flyer|brochure)/i.test(fileName),
    });
  });

  return Object.values(groupedBatches)
    .sort((a, b) => b.batchNumber - a.batchNumber)
    .map((batch) => {
      const sortedItems = batch.items
        .filter((item) => Boolean(item.src))
        .sort((a, b) => {
          // 1. Cover photo always first
          if (a.isCover && !b.isCover) return -1;
          if (!a.isCover && b.isCover) return 1;
          // 2. Posters/flyers second
          if (a.isPoster && !b.isPoster) return -1;
          if (!a.isPoster && b.isPoster) return 1;
          // 3. Remaining images sorted naturally (01, 02, ...)
          return a.fileName.localeCompare(b.fileName, undefined, { numeric: true });
        });

      const sortedImages = sortedItems.map((item) => item.src);
      const groupOnlyImages = sortedItems
        .filter((item) => !item.isPoster)
        .map((item) => item.src);

      return {
        id: batch.id,
        batchNumber: batch.batchNumber,
        label: batch.label,
        heading: batch.heading,
        cover: sortedImages[0] || '',
        images: sortedImages,
        groupImages: groupOnlyImages,
      };
    });
}

function resolveEventBucketKey(folderName, fileName) {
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

function loadEventsFromContext(context) {
  const buckets = {
    'pre-christmas-bangalore-2026': [],
    'pre-christmas-hyderabad-2026': [],
    'christmas-outreach-carols': [],
    'annual-convocations-portraits': [],
  };

  if (context) {
    context.keys().forEach((key) => {
      if (!IMAGE_EXTENSIONS_REGEX.test(key)) return;
      const match = key.match(/^\.\/([^/]+)\/(.+)$/);
      const folderName = match ? match[1] : '';
      const fileName = match ? match[2] : key;
      const src = resolveAssetUrl(context(key));
      if (!src) return;

      const bucketKey = resolveEventBucketKey(folderName, fileName);
      buckets[bucketKey].push({ fileName, src });
    });
  }

  const definitions = [
    {
      id: 'pre-christmas-bangalore-2026',
      subFolderId: 'pre-christmas-bangalore-2026',
      city: 'bangalore',
      badge: 'BANGALORE',
      label: 'Pre-Christmas 2026 – Bangalore • బెంగళూరు',
      heading: 'Pre-Christmas Celebration 2026 – Bangalore • బెంగళూరు',
      description: 'Campus worship, carols, fellowship, and festive portraits.',
    },
    {
      id: 'pre-christmas-hyderabad-2026',
      subFolderId: 'pre-christmas-hyderabad-2026',
      city: 'hyderabad',
      badge: 'HYDERABAD',
      label: 'Pre-Christmas 2026 – Hyderabad • హైదరాబాద్',
      heading: 'Pre-Christmas Celebration 2026 – Hyderabad • హైదరాబాద్',
      description: 'Fellowship gathering, worship, and Christmas celebrations.',
    },
    {
      id: 'christmas-outreach-carols',
      subFolderId: 'christmas-outreach-carols',
      city: 'all',
      badge: 'OUTREACH',
      label: 'Christmas Outreach & Carols',
      heading: 'Christmas Outreach & Carols',
      description: 'Carol singing, village ministry, and community gift drives.',
    },
    {
      id: 'annual-convocations-portraits',
      subFolderId: 'annual-convocations-portraits',
      city: 'all',
      badge: 'ARCHIVE',
      label: 'Annual Convocations & Batch Portraits',
      heading: 'Annual Convocations & Highlights',
      description: 'Special event highlights separate from Batch-Wise Pictures.',
    },
  ];

  return definitions.map((def) => {
    const sorted = buckets[def.id].sort((a, b) =>
      a.fileName.localeCompare(b.fileName, undefined, { numeric: true })
    );
    return {
      ...def,
      images: sorted.map((item) => item.src),
    };
  });
}

function buildHeroBannerSlides(batches, defaultOathBanner) {
  const slides = [];

  if (defaultOathBanner) {
    slides.push({
      id: 'graduating-oath',
      batchLabel: '6th & 7th Batch Graduation Oath',
      caption: '6th & 7th Batch Graduation — Bible Training Course',
      src: defaultOathBanner,
    });
  }

  batches.forEach((batch) => {
    const photos =
      batch.groupImages && batch.groupImages.length > 0
        ? batch.groupImages
        : batch.images;

    photos.forEach((imgSrc, idx) => {
      if (!imgSrc) return;
      slides.push({
        id: `${batch.id}-slide-${idx + 1}`,
        batchLabel: `${batch.label} Group Picture ${idx + 1}`,
        caption: `${batch.label} — Bible Training Course`,
        src: imgSrc,
      });
    });
  });

  return slides;
}

const batchContext = require.context(
  './batches',
  true,
  /\.(png|jpe?g|webp|gif)$/i
);

let eventsContext = null;
try {
  eventsContext = require.context(
    './EventImages',
    true,
    /\.(png|jpe?g|webp|gif)$/i
  );
} catch {
  eventsContext = null;
}

export let dynamicBatches = loadBatchesFromContext(batchContext);
export let dynamicEvents = loadEventsFromContext(eventsContext);
export let heroBannerSlides = buildHeroBannerSlides(dynamicBatches, heroBannerImage);

if (module.hot) {
  module.hot.accept(batchContext.id, () => {
    const updatedContext = require.context(
      './batches',
      true,
      /\.(png|jpe?g|webp|gif)$/i
    );
    dynamicBatches = loadBatchesFromContext(updatedContext);
    heroBannerSlides = buildHeroBannerSlides(dynamicBatches, heroBannerImage);
    window.dispatchEvent(
      new CustomEvent('cbc-batches-updated', { detail: dynamicBatches })
    );
  });

  if (eventsContext) {
    module.hot.accept(eventsContext.id, () => {
      dynamicEvents = loadEventsFromContext(eventsContext);
      window.dispatchEvent(
        new CustomEvent('cbc-events-updated', { detail: dynamicEvents })
      );
    });
  }
}

export const leaderImages = {
  rubenPhoto,
  stephenPhoto,
  rajuPhoto,
  rajaShekarPhoto,
};

export { cbcLogo, cbcCoursesPoster, heroBannerImage, ProfStefenSureshPhonepeQr };