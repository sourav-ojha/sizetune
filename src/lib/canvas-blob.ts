/**
 * Saves a canvas as a picture. Use this instead of `canvas.toBlob`: after a mouse click Chrome can leave the encoding to idle time that never comes,
 * and starts it only after about 6.7 seconds. While frames are being asked for, there is idle time between them and it takes milliseconds.
 */
export function canvasToBlob(canvas: HTMLCanvasElement, type?: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    let waiting = true;
    const frame = () => { if (waiting) requestAnimationFrame(frame); };
    try { canvas.toBlob((blob) => { waiting = false; resolve(blob); }, type, quality); } catch (e) { reject(e); return; } // a tainted canvas throws
    frame();
  });
}
