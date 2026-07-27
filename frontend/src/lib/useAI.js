import { useCallback, useState } from "react";
import { base44 } from "@/api/base44Client";

/** Read a File/Blob into a data: URL (base64) for vision prompts. */
export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

// Normalize an image input into what invokeLLM expects:
//   File/Blob       -> { base64: <dataUrl>, mediaType }
//   { url }         -> passthrough (server fetches the Storage URL)
//   { base64, ... } -> passthrough
async function normalizeImage(img) {
  if (typeof File !== "undefined" && img instanceof File) {
    return { base64: await fileToDataUrl(img), mediaType: img.type || "image/jpeg" };
  }
  if (typeof Blob !== "undefined" && img instanceof Blob) {
    return { base64: await fileToDataUrl(img), mediaType: img.type || "image/jpeg" };
  }
  return img; // { url } or { base64, mediaType }
}

/**
 * Single entry point for AI across the app. `feature` is a slug used for the
 * server-side audit log / usage attribution (e.g. "rx_scan", "ask_kubia").
 *
 *   const { run, loading, error } = useAI("rx_scan");
 *   const data = await run({ prompt, system, images: [file], expectJson: true });
 *
 * Returns parsed JSON when `expectJson` is true, otherwise the text string.
 */
export function useAI(feature = "general") {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(
    async ({ prompt, system, images, expectJson = false, provider, model, maxTokens, temperature } = {}) => {
      setLoading(true);
      setError(null);
      try {
        const imgs = images && images.length ? await Promise.all(images.map(normalizeImage)) : undefined;
        const res = await base44.functions.invoke("invokeLLM", {
          feature, prompt, system, images: imgs,
          expectJson, provider, model, maxTokens, temperature,
        });
        return expectJson ? res.json : res.text;
      } catch (e) {
        setError(e);
        throw e;
      } finally {
        setLoading(false);
      }
    },
    [feature],
  );

  return { run, loading, error };
}
