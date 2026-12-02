// Pure-JS core QR encoder (avoids Node-only `pngjs`/`fs`/`stream` entrypoints in React Native).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const qrCore = require("qrcode/lib/core/qrcode") as {
  create: (
    text: string,
    options?: { errorCorrectionLevel?: "L" | "M" | "Q" | "H" },
  ) => {
    modules: {
      size: number;
      data: ArrayLike<number>;
    };
  };
};

export interface QrSvgMatrix {
  moduleCount: number;
  viewBoxSize: number;
  pathData: string;
}

const IMAGE_URI_PATTERN = /^(https?:\/\/|data:image\/|file:\/\/|content:\/\/)/i;

/**
 * Returns true when `value` is a fetchable/embedded image URI rather than a raw QR payload string.
 */
export function isQrImageUri(value?: string | null): boolean {
  if (!value) return false;
  return IMAGE_URI_PATTERN.test(value.trim());
}

/**
 * Encodes a raw QRIS/EMVCo string into a single SVG path with quiet zone padding for `react-native-svg`.
 */
export function buildQrCodeMatrixPath(
  value?: string | null,
  quietZoneModules = 2,
): QrSvgMatrix | null {
  const normalized = value?.trim();
  if (!normalized || isQrImageUri(normalized)) {
    return null;
  }

  try {
    const encoded = qrCore.create(normalized, { errorCorrectionLevel: "M" });
    const size = encoded.modules.size;
    const data = encoded.modules.data;
    if (!size || data.length < size * size) {
      return null;
    }

    const parts: string[] = [];
    for (let row = 0; row < size; row += 1) {
      const y = row + quietZoneModules;
      let runStart = -1;
      for (let col = 0; col <= size; col += 1) {
        const isDark = col < size && Boolean(data[row * size + col]);
        if (isDark && runStart === -1) {
          runStart = col;
        } else if (!isDark && runStart !== -1) {
          const x = runStart + quietZoneModules;
          const width = col - runStart;
          parts.push(`M${x} ${y}h${width}v1h-${width}z`);
          runStart = -1;
        }
      }
    }

    return {
      moduleCount: size,
      viewBoxSize: size + quietZoneModules * 2,
      pathData: parts.join(""),
    };
  } catch {
    return null;
  }
}
