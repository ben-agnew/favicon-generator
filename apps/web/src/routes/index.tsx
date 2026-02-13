import { createFileRoute } from "@tanstack/react-router";
import JSZip from "jszip";
import { Download, FileArchive, MoonStar, Sparkles, SunMedium, UploadCloud } from "lucide-react";
import { type ChangeEvent, type DragEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeSwitcher } from "@/components/theme-switcher";
import {
  PNG_OUTPUTS,
  createBrowserConfig,
  createHtmlSnippet,
  createRootManifest,
  type ExportMode,
  generateModeAssets,
  generatePngAtSize,
} from "@/lib/favicon";

export const Route = createFileRoute("/")({
  component: HomeComponent,
});

const FILE_ACCEPT = ".png,.svg,image/png,image/svg+xml";

function sanitizeZipName(zipName: string) {
  const trimmed = zipName.trim();

  if (!trimmed) {
    return "favicon-pack";
  }

  return trimmed.replace(/[^a-zA-Z0-9-_]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

function isSupportedFile(file: File) {
  const lowerName = file.name.toLowerCase();
  const png = file.type === "image/png" || lowerName.endsWith(".png");
  const svg = file.type === "image/svg+xml" || lowerName.endsWith(".svg");
  return png || svg;
}

function isSvg(file: File | null) {
  if (!file) {
    return false;
  }

  const lowerName = file.name.toLowerCase();
  return file.type === "image/svg+xml" || lowerName.endsWith(".svg");
}

function selectFile(
  file: File | null,
  onSelect: (file: File | null) => void,
  onError: (message: string) => void,
) {
  if (!file) {
    onSelect(null);
    return;
  }

  if (!isSupportedFile(file)) {
    onError("Only PNG and SVG files are supported.");
    return;
  }

  onSelect(file);
}

function pickSingleFile(
  event: ChangeEvent<HTMLInputElement>,
  onSelect: (file: File | null) => void,
  onError: (message: string) => void,
) {
  const selected = event.currentTarget.files?.[0] ?? null;
  selectFile(selected, onSelect, onError);

  if (selected && !isSupportedFile(selected)) {
    event.currentTarget.value = "";
  }
}

function dropSingleFile(
  event: DragEvent<HTMLLabelElement>,
  onSelect: (file: File | null) => void,
  onError: (message: string) => void,
  setDragging: (value: boolean) => void,
) {
  event.preventDefault();
  setDragging(false);

  const selected = event.dataTransfer.files?.[0] ?? null;
  selectFile(selected, onSelect, onError);
}

function HomeComponent() {
  const [lightSource, setLightSource] = useState<File | null>(null);
  const [darkSource, setDarkSource] = useState<File | null>(null);
  const [zipName, setZipName] = useState("brand-favicons");
  const [busy, setBusy] = useState(false);
  const [exportMode, setExportMode] = useState<ExportMode>("modern");
  const [message, setMessage] = useState("Upload your master icon and export a complete favicon pack.");
  const [error, setError] = useState("");
  const [lightPreview, setLightPreview] = useState("");
  const [darkPreview, setDarkPreview] = useState("");
  const [lightDragging, setLightDragging] = useState(false);
  const [darkDragging, setDarkDragging] = useState(false);

  useEffect(() => {
    if (!lightSource) {
      setLightPreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(lightSource);
    setLightPreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [lightSource]);

  useEffect(() => {
    if (!darkSource) {
      setDarkPreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(darkSource);
    setDarkPreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [darkSource]);

  async function handleExport() {
    if (!lightSource) {
      setError("Add at least a light-mode source icon before exporting.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("Generating favicon assets in your browser...");

    try {
      const zip = new JSZip();
      const lightAssets = await generateModeAssets(lightSource, "light");
      const darkAssets = await generateModeAssets(darkSource ?? lightSource, "dark");

      lightAssets.assets.forEach((value, key) => {
        zip.file(key, value);
      });

      darkAssets.assets.forEach((value, key) => {
        zip.file(key, value);
      });

      lightAssets.flatAssets.forEach((value, key) => {
        zip.file(key, value);
      });

      if (exportMode === "full-compat") {
        zip.file("site.webmanifest", createRootManifest());
        zip.file("browserconfig.xml", createBrowserConfig("#ffffff"));
        zip.file("mstile-150x150.png", await generatePngAtSize(lightSource, 150));

        const light32 = lightAssets.flatAssets.get("favicon-32x32.png");
        const dark32 = darkAssets.flatAssets.get("favicon-32x32.png");

        if (light32) {
          zip.file("favicon-light-32x32.png", light32);
        }

        if (dark32) {
          zip.file("favicon-dark-32x32.png", dark32);
        }

        if (isSvg(lightSource)) {
          zip.file("favicon-light.svg", lightSource);
        }

        if (isSvg(darkSource) && darkSource !== null) {
          zip.file("favicon-dark.svg", darkSource);
        } else if (!darkSource && isSvg(lightSource)) {
          zip.file("favicon-dark.svg", lightSource);
        }
      }

      const includeSvgIcons = isSvg(lightSource) || isSvg(darkSource);
      const htmlSnippet = createHtmlSnippet({
        includeDarkAssets: Boolean(darkSource),
        exportMode,
        includeSvgIcons,
      });

      zip.file(
        "favicon-usage.html",
        `${htmlSnippet}\n`,
      );

      if (exportMode === "full-compat") {
        zip.file("favicon-snippet.html", `${htmlSnippet}\n`);
      }

      zip.file(
        "README.txt",
        [
          "Favicon Pack",
          `Mode: ${exportMode}`,
          "",
          "- Root files are ready-to-drop for default browsers.",
          "- /light and /dark include color-mode specific assets.",
          "- Use favicon-usage.html to copy <head> tags.",
          exportMode === "full-compat"
            ? "- Legacy compatibility files are included (browserconfig, mstile, alternate snippet)."
            : "- Export profile is optimized for modern browsers.",
          "",
          "Generated entirely in-browser by Favicon Studio.",
        ].join("\n"),
      );

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const downloadUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement("a");
      const normalizedName = sanitizeZipName(zipName) || "favicon-pack";

      link.href = downloadUrl;
      link.download = `${normalizedName}.zip`;
      link.click();

      URL.revokeObjectURL(downloadUrl);

      setMessage("Done. Your favicon ZIP is ready.");
    } catch (generationError) {
      const errorMessage =
        generationError instanceof Error ? generationError.message : "Something went wrong during export.";
      setError(errorMessage);
      setMessage("Export failed. Check the error below.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative min-h-svh overflow-hidden px-4 py-8 sm:px-6 lg:px-10">
      <div className="pointer-events-none absolute inset-0 aurora-grid" />

      <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[1.15fr_1fr]">
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <ThemeSwitcher />
          </div>
          <h1 className="text-balance text-4xl font-semibold leading-tight md:text-5xl">
            Create every favicon asset for light and dark mode.
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground md:text-base">
            Upload PNG or SVG artwork, process everything client-side, and export a production-ready ZIP.
          </p>

          <Card className="card-glass">
            <CardHeader>
              <CardTitle>Source Files</CardTitle>
              <CardDescription>
                The dark file is optional. If omitted, the light file will be reused for dark mode assets.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="light-source">
                  <SunMedium className="size-3.5" />
                  Light mode source
                </Label>
                <label
                  htmlFor="light-source"
                  className={`dropzone ${lightDragging ? "dropzone-active" : ""}`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setLightDragging(true);
                  }}
                  onDragLeave={(event) => {
                    event.preventDefault();
                    setLightDragging(false);
                  }}
                  onDrop={(event) => {
                    setError("");
                    dropSingleFile(event, setLightSource, setError, setLightDragging);
                  }}
                >
                  <input
                    id="light-source"
                    type="file"
                    accept={FILE_ACCEPT}
                    className="sr-only"
                    onChange={(event) => {
                      setError("");
                      pickSingleFile(event, setLightSource, setError);
                    }}
                  />
                  <UploadCloud className="size-5" />
                  <p className="dropzone-title">Drop PNG or SVG here</p>
                  <p className="dropzone-subtitle">or click to browse</p>
                  {lightPreview ? (
                    <div className="dropzone-preview-wrap">
                      <img src={lightPreview} alt="Light source preview" className="dropzone-preview-image" />
                    </div>
                  ) : null}
                  {lightSource ? <p className="dropzone-file">{lightSource.name}</p> : null}
                </label>
              </div>
              <div className="space-y-2">
                <Label htmlFor="dark-source">
                  <MoonStar className="size-3.5" />
                  Dark mode source (optional)
                </Label>
                <label
                  htmlFor="dark-source"
                  className={`dropzone ${darkDragging ? "dropzone-active" : ""}`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDarkDragging(true);
                  }}
                  onDragLeave={(event) => {
                    event.preventDefault();
                    setDarkDragging(false);
                  }}
                  onDrop={(event) => {
                    setError("");
                    dropSingleFile(event, setDarkSource, setError, setDarkDragging);
                  }}
                >
                  <input
                    id="dark-source"
                    type="file"
                    accept={FILE_ACCEPT}
                    className="sr-only"
                    onChange={(event) => {
                      setError("");
                      pickSingleFile(event, setDarkSource, setError);
                    }}
                  />
                  <UploadCloud className="size-5" />
                  <p className="dropzone-title">Drop PNG or SVG here</p>
                  <p className="dropzone-subtitle">or click to browse</p>
                  {darkPreview ? (
                    <div className="dropzone-preview-wrap">
                      <img src={darkPreview} alt="Dark source preview" className="dropzone-preview-image" />
                    </div>
                  ) : null}
                  {darkSource ? <p className="dropzone-file">{darkSource.name}</p> : null}
                </label>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="zip-name">
                  <FileArchive className="size-3.5" />
                  ZIP filename
                </Label>
                <Input
                  id="zip-name"
                  value={zipName}
                  onChange={(event) => setZipName(event.target.value)}
                  placeholder="brand-favicons"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>
                  <Sparkles className="size-3.5" />
                  Export mode
                </Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    variant={exportMode === "modern" ? "default" : "outline"}
                    onClick={() => setExportMode("modern")}
                  >
                    Modern
                  </Button>
                  <Button
                    variant={exportMode === "full-compat" ? "default" : "outline"}
                    onClick={() => setExportMode("full-compat")}
                  >
                    Full compatibility
                  </Button>
                </div>
              </div>
            </CardContent>
            <CardFooter className="justify-between gap-3">
              <p className="text-xs text-muted-foreground">{message}</p>
              <Button disabled={!lightSource || busy} onClick={handleExport}>
                {busy ? (
                  <>
                    <UploadCloud className="size-4 animate-pulse" />
                    Building ZIP...
                  </>
                ) : (
                  <>
                    <Download className="size-4" />
                    Download ZIP
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>

          {error ? (
            <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </section>

        <aside className="grid gap-6">
          <Card className="card-glass">
            <CardHeader>
              <CardTitle>Live Preview</CardTitle>
              <CardDescription>Quick look at the uploaded icon sources.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="preview-tile preview-tile-light">
                <p className="text-xs font-medium uppercase tracking-[0.15em] opacity-75">Light</p>
                {lightPreview ? (
                  <img src={lightPreview} alt="Light preview" className="size-18 object-contain" />
                ) : (
                  <div className="placeholder-icon placeholder-icon-light">No file</div>
                )}
              </div>
              <div className="preview-tile preview-tile-dark">
                <p className="text-xs font-medium uppercase tracking-[0.15em] opacity-75">Dark</p>
                {darkPreview ? (
                  <img src={darkPreview} alt="Dark preview" className="size-18 object-contain" />
                ) : lightPreview ? (
                  <img src={lightPreview} alt="Dark preview fallback" className="size-18 object-contain" />
                ) : (
                  <div className="placeholder-icon placeholder-icon-dark">No file</div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="card-glass">
            <CardHeader>
              <CardTitle>Included Assets</CardTitle>
              <CardDescription>
                {exportMode === "full-compat"
                  ? "Full mode includes modern outputs plus legacy compatibility files."
                  : "Modern mode includes the essential current favicon set."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <ul className="space-y-1 text-xs text-muted-foreground">
                <li>• favicon.ico (16 / 32 / 48)</li>
                {PNG_OUTPUTS.map((output) => (
                  <li key={output.filename}>
                    • {output.filename.replace(".png", "")} ({output.size}×{output.size})
                  </li>
                ))}
                <li>• site.webmanifest (per mode)</li>
                <li>• favicon-usage.html snippet</li>
                {exportMode === "full-compat" ? (
                  <>
                    <li>• browserconfig.xml</li>
                    <li>• mstile-150x150.png</li>
                    <li>• favicon-snippet.html</li>
                  </>
                ) : null}
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>
    </main>
  );
}
