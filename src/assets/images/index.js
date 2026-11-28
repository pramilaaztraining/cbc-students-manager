// src/assets/images/index.js
import cbcLogo from './CBC Logo.jpeg';
import rubenPhoto from './Leadership/Rev_G_RubenRavi Kumar.png';
import stephenPhoto from './Leadership/Prof_StephenSureshBabu.png';
import rajuPhoto from './Leadership/Prof_EmmanuelRaju.png';
import cbcCoursesPoster from './CBC_Courses.png';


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
      src: context(key),
      isPoster: /poster/i.test(fileName),
    });
  });

  return Object.values(groupedBatches)
    .sort((a, b) => b.batchNumber - a.batchNumber)
    .map((batch) => {
      const sortedImages = batch.items
        .sort((a, b) => {
          if (a.isPoster && !b.isPoster) return -1;
          if (!a.isPoster && b.isPoster) return 1;
          return a.fileName.localeCompare(b.fileName, undefined, { numeric: true });
        })
        .map((item) => item.src);

      return {
        id: batch.id,
        batchNumber: batch.batchNumber,
        label: batch.label,
        heading: batch.heading,
        images: sortedImages,
      };
    });
}

const batchContext = require.context(
  './batches',
  true,
  /\.(png|jpe?g|jpeg|webp|gif)$/i
);

export let dynamicBatches = loadBatchesFromContext(batchContext);

if (module.hot) {
  module.hot.accept(batchContext.id, () => {
    const updatedContext = require.context(
      './batches',
      true,
      /\.(png|jpe?g|jpeg|webp|gif)$/i
    );
    dynamicBatches = loadBatchesFromContext(updatedContext);
    window.dispatchEvent(new CustomEvent('cbc-batches-updated', { detail: dynamicBatches }));
  });
}

export const leaderImages = {
  rubenPhoto,
  stephenPhoto,
  rajuPhoto,
};


// ... existing batch & leader image code ...

export { cbcLogo, cbcCoursesPoster };

