/** Loads an image for drawing onto a canvas. Pictures from another origin
 *  (the design graphics on Cloudinary) need `crossOrigin: "anonymous"`,
 *  or the canvas is "tainted" and can't be saved as PNG. */
export function loadImage(src: string, crossOrigin?: "anonymous"): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    if (crossOrigin) image.crossOrigin = crossOrigin;
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image did not load"));
    image.src = src;
  });
}
