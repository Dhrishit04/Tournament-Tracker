import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { PlaceHolderImages } from "./placeholder-images";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getImageUrl(url?: string) {
  if (url?.startsWith('data:image')) {
    return { imageUrl: url, imageHint: 'custom image' };
  }
  const placeholder = PlaceHolderImages.find((p) => p.id === url);
  if (placeholder) {
    return { imageUrl: placeholder.imageUrl, imageHint: placeholder.imageHint };
  }
  // Fallback for not found or undefined url
  // png: next/image rejects placehold.co's default SVG with a 400
  return { imageUrl: 'https://placehold.co/80x80/png', imageHint: 'placeholder' };
}

/** Picks one of the 4 bundled placeholder images (1-4) for a new team or player. */
export function randomPlaceholderIndex() {
  return (crypto.getRandomValues(new Uint8Array(1))[0] % 4) + 1;
}

/** Reads an upload as a data URL, shrunk so its longest edge is at most maxEdge px (never enlarged). */
export async function fileToDataUrl(file: File, maxEdge: number): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  if (k === 1) {
    bmp.close();
    // already small enough: keep the original bytes rather than re-encoding them
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  // PNG keeps logo transparency; JPEG stays JPEG
  return file.type === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9);
}
