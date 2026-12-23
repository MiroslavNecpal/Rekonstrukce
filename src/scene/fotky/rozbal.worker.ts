/** Rozbalí fotku a nareže ju na pásy mimo hlavného vlákna, aby sa obraz pri pohybe nezasekol. */
export type Uloha = { id: number; url: string; pas: number };
export type Rozbalene = { id: number; w: number; h: number; pasy: (ImageBitmap | Uint8Array<ArrayBuffer>)[] } | { id: number; chyba: true };

const ja = self as unknown as { onmessage: (e: MessageEvent<Uloha>) => void; postMessage: (x: Rozbalene, prenos?: Transferable[]) => void };
ja.onmessage = async ({ data: { id, url, pas } }) => {
  try {
    const img = await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const { width: w, height: h } = img;
    // hotové body: obrázok by sa inak naozaj rozbalil až pri prvom použití v hlavnom vlákne (30 – 60 ms)
    const g = pas && typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }) : null;
    if (g) {
      g.drawImage(img, 0, 0);
      img.close();
      const pasy = Array.from({ length: Math.ceil(h / pas) }, (_, i) => new Uint8Array(g.getImageData(0, i * pas, w, Math.min(pas, h - i * pas)).data.buffer));
      ja.postMessage({ id, w, h, pasy }, pasy.map((p) => p.buffer));
      return;
    }
    const pasy = pas ? await Promise.all(Array.from({ length: Math.ceil(h / pas) }, (_, i) => createImageBitmap(img, 0, i * pas, w, Math.min(pas, h - i * pas), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))) : [img];
    if (pas) img.close();
    ja.postMessage({ id, w, h, pasy }, pasy);
  } catch {
    ja.postMessage({ id, chyba: true });
  }
};
