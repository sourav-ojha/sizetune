// Draws an A4 page at 300 DPI as a phone scan would show it: paper grain, uneven light, small print. Runs inside the page.
export async function drawPage({ w, h }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = '#f7f5f0'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#1c1c1f';
  const pt = 300 / 72, left = 230, width = w - 460;
  const text = (s, px, y, font = 'Georgia, serif', weight = 400) => { x.font = `${weight} ${px}px ${font}`; x.fillText(s, left, y); };
  text('Sample Institute of Test Pages', 20 * pt, 330, 'Georgia, serif', 700);
  text('Statement of marks (example, not a real document)', 13 * pt, 430);
  x.fillRect(left, 480, width, 5);
  const lines = ['Name of candidate: A. Example', 'Roll number: 0000 1234 5678', 'Examination: Sample paper, second session', 'Date of issue: 12 March 2026'];
  lines.forEach((l, i) => text(l, 12 * pt, 600 + i * 84));
  const rows = [['Subject', 'Maximum', 'Obtained', 'Grade'], ['English', '100', '78', 'B'], ['Mathematics', '100', '91', 'A'], ['Physics', '100', '84', 'A'], ['Chemistry', '100', '69', 'C'], ['Computer Science', '100', '95', 'A'], ['Physical Education', '100', '88', 'A']];
  const cols = [0, 900, 1330, 1760];
  x.strokeStyle = '#333'; x.lineWidth = 3;
  rows.forEach((r, i) => { const y = 1010 + i * 118; x.strokeRect(left, y, width, 118); r.forEach((t, j) => { x.font = `${i ? 400 : 700} ${12 * pt}px Georgia, serif`; x.fillText(t, left + 34 + cols[j], y + 76); }); });
  const para = 'This page exists to show how printed text survives compression. It is set in the sizes a form or certificate usually has: headings at 20 points, body text at 12 points and notes at 8 points. When a scan is squeezed under a small limit, the notes at the foot of the page are the first thing to become unreadable, then the table, and the heading last. Compare the same paragraph at each limit before you decide how small your own scan can be.';
  const wrap = (s, px, y, lh) => { x.font = `400 ${px}px Georgia, serif`; let line = ''; for (const word of s.split(' ')) { if (x.measureText(line + word).width > width) { x.fillText(line, left, y); y += lh; line = ''; } line += word + ' '; } x.fillText(line, left, y); return y + lh; };
  let y = wrap(para, 12 * pt, 1990, 78);
  y = wrap(para, 10 * pt, y + 60, 64);
  wrap('Notes. ' + para, 8 * pt, y + 60, 50);
  // A round stamp and a pen stroke: the coloured, thin detail that JPEG blurs first.
  x.strokeStyle = 'rgba(60,70,170,.75)'; x.lineWidth = 8; x.beginPath(); x.arc(1930, 3130, 170, 0, 7); x.stroke(); x.beginPath(); x.arc(1930, 3130, 128, 0, 7); x.stroke();
  x.fillStyle = 'rgba(60,70,170,.8)'; x.font = `700 ${11 * pt}px Georgia, serif`; x.textAlign = 'center'; x.fillText('SAMPLE', 1930, 3146);
  // Uneven light and sensor grain, seeded so every run gives the same page.
  const d = x.getImageData(0, 0, w, h), a = d.data; let s = 7;
  const smooth = (px, py) => 1 - 0.10 * (px / w) - 0.07 * (py / h) - 0.04 * Math.sin((px + py) / 900);
  for (let i = 0; i < a.length; i += 4) { const p = i / 4, k = smooth(p % w, (p / w) | 0); s = (s * 1103515245 + 12345) & 0x7fffffff; const n = (((s >> 8) & 255) / 255 - 0.5) * 11; for (let j = 0; j < 3; j++) a[i + j] = a[i + j] * k + n; }
  x.putImageData(d, 0, 0);
  return c.toDataURL('image/png');
}
