export type FaviconMode = "light" | "dark";
export type ExportMode = "modern" | "full-compat";

export const PNG_OUTPUTS = [
  { filename: "favicon-16x16.png", size: 16 },
  { filename: "favicon-32x32.png", size: 32 },
  { filename: "apple-touch-icon.png", size: 180 },
  { filename: "android-chrome-192x192.png", size: 192 },
  { filename: "android-chrome-512x512.png", size: 512 },
] as const;

function renderImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to decode image source."));
    };

    image.src = objectUrl;
  });
}

async function rasterizeToPng(file: File, size: number): Promise<Blob> {
  const image = await renderImage(file);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D context is not available in this browser.");
  }

  context.clearRect(0, 0, size, size);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, size, size);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error(`Could not create ${size}x${size} PNG.`));
        return;
      }

      resolve(blob);
    }, "image/png");
  });
}

async function createIcoFromPngs(entries: Array<{ size: number; blob: Blob }>): Promise<Blob> {
  const pngEntries = await Promise.all(
    entries.map(async ({ size, blob }) => ({
      size,
      data: new Uint8Array(await blob.arrayBuffer()),
    })),
  );

  const directorySize = 6 + pngEntries.length * 16;
  const imageBytes = pngEntries.reduce((total, current) => total + current.data.byteLength, 0);
  const output = new Uint8Array(directorySize + imageBytes);
  const view = new DataView(output.buffer);

  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, pngEntries.length, true);

  let offset = directorySize;

  pngEntries.forEach((entry, index) => {
    const directoryOffset = 6 + index * 16;

    view.setUint8(directoryOffset, entry.size === 256 ? 0 : entry.size);
    view.setUint8(directoryOffset + 1, entry.size === 256 ? 0 : entry.size);
    view.setUint8(directoryOffset + 2, 0);
    view.setUint8(directoryOffset + 3, 0);
    view.setUint16(directoryOffset + 4, 1, true);
    view.setUint16(directoryOffset + 6, 32, true);
    view.setUint32(directoryOffset + 8, entry.data.byteLength, true);
    view.setUint32(directoryOffset + 12, offset, true);

    output.set(entry.data, offset);
    offset += entry.data.byteLength;
  });

  return new Blob([output], { type: "image/x-icon" });
}

function createManifest(mode: FaviconMode) {
  const isLight = mode === "light";

  return JSON.stringify(
    {
      name: `Website (${mode} mode)`,
      short_name: "Website",
      theme_color: isLight ? "#ffffff" : "#0a0a0a",
      background_color: isLight ? "#ffffff" : "#0a0a0a",
      display: "standalone",
      icons: [
        {
          src: `./android-chrome-192x192.png`,
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: `./android-chrome-512x512.png`,
          sizes: "512x512",
          type: "image/png",
        },
      ],
    },
    null,
    2,
  );
}

export function createRootManifest() {
  return JSON.stringify(
    {
      name: "Website",
      short_name: "Website",
      icons: [
        {
          src: "./android-chrome-192x192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: "./android-chrome-512x512.png",
          sizes: "512x512",
          type: "image/png",
        },
      ],
      theme_color: "#ffffff",
      background_color: "#ffffff",
      display: "standalone",
    },
    null,
    2,
  );
}

export function createBrowserConfig(tileColor = "#ffffff") {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    "<browserconfig>",
    "\t<msapplication>",
    "\t\t<tile>",
    '\t\t\t<square150x150logo src="./mstile-150x150.png"/>',
    `\t\t\t<TileColor>${tileColor}</TileColor>`,
    "\t\t</tile>",
    "\t</msapplication>",
    "</browserconfig>",
  ].join("\n");
}

export function createHtmlSnippet({
  includeDarkAssets,
  exportMode,
  includeSvgIcons,
}: {
  includeDarkAssets: boolean;
  exportMode: ExportMode;
  includeSvgIcons: boolean;
}) {
  if (exportMode === "full-compat") {
    const lines = [
      '<link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png" />',
      '<link rel="icon" type="image/png" sizes="32x32" href="./favicon-32x32.png" />',
      '<link rel="icon" type="image/png" sizes="16x16" href="./favicon-16x16.png" />',
      '<link rel="manifest" href="./site.webmanifest" />',
      '<link rel="shortcut icon" href="./favicon.ico" />',
    ];

    if (includeDarkAssets) {
      lines.push(
        '<link rel="icon" type="image/png" sizes="32x32" href="./favicon-light-32x32.png" media="(prefers-color-scheme: light)" />',
        '<link rel="icon" type="image/png" sizes="32x32" href="./favicon-dark-32x32.png" media="(prefers-color-scheme: dark)" />',
      );

      if (includeSvgIcons) {
        lines.push(
          '<link rel="icon" href="./favicon-light.svg" type="image/svg+xml" media="(prefers-color-scheme: light)" />',
          '<link rel="icon" href="./favicon-dark.svg" type="image/svg+xml" media="(prefers-color-scheme: dark)" />',
        );
      }
    }

    return lines.join("\n");
  }

  const lines = [
    '<link rel="icon" href="./favicon.ico" sizes="any">',
    '<link rel="icon" type="image/png" sizes="32x32" href="./favicon-32x32.png">',
    '<link rel="icon" type="image/png" sizes="16x16" href="./favicon-16x16.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png">',
    '<link rel="manifest" href="./site.webmanifest">',
  ];

  if (includeDarkAssets) {
    lines.push(
      '<link rel="icon" media="(prefers-color-scheme: light)" href="./light/favicon.ico">',
      '<link rel="icon" media="(prefers-color-scheme: dark)" href="./dark/favicon.ico">',
    );
  }

  return lines.join("\n");
}

export async function generatePngAtSize(sourceFile: File, size: number) {
  return rasterizeToPng(sourceFile, size);
}

export async function generateModeAssets(sourceFile: File, mode: FaviconMode) {
  const output = new Map<string, Blob | string>();
  const pngByFilename = new Map<string, Blob>();

  const icoPngEntries = await Promise.all(
    [16, 32, 48].map(async (size) => ({
      size,
      blob: await rasterizeToPng(sourceFile, size),
    })),
  );

  const icoBlob = await createIcoFromPngs(icoPngEntries);
  output.set(`${mode}/favicon.ico`, icoBlob);

  const pngOutputs = await Promise.all(
    PNG_OUTPUTS.map(async ({ filename, size }) => ({
      filename,
      blob: await rasterizeToPng(sourceFile, size),
    })),
  );

  pngOutputs.forEach(({ filename, blob }) => {
    pngByFilename.set(filename, blob);
    output.set(`${mode}/${filename}`, blob);
  });

  output.set(`${mode}/site.webmanifest`, createManifest(mode));

  if (sourceFile.name.toLowerCase().endsWith(".svg") || sourceFile.type === "image/svg+xml") {
    output.set(`${mode}/favicon.svg`, sourceFile);
  }

  return {
    assets: output,
    flatAssets: new Map<string, Blob>([
      ["favicon.ico", icoBlob],
      ...Array.from(pngByFilename.entries()),
    ]),
  };
}
