// Renders bust.frag in tiles (one full-size draw can trip the GPU watchdog) and returns a PNG data URL. Runs inside the page.
export async function renderBust({ src, w, h, tile = 300 }) {
  const c = document.createElement('canvas'); c.width = tile; c.height = tile;
  const g = c.getContext('webgl2', { preserveDrawingBuffer: true });
  const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
  const p = g.createProgram();
  g.attachShader(p, sh(g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}'));
  g.attachShader(p, sh(g.FRAGMENT_SHADER, src)); g.linkProgram(p); g.useProgram(p);
  g.uniform2f(g.getUniformLocation(p, 'uRes'), w, h); const off = g.getUniformLocation(p, 'uOff');
  const out = document.createElement('canvas'); out.width = w; out.height = h; const x = out.getContext('2d');
  for (let ty = 0; ty < h; ty += tile) for (let tx = 0; tx < w; tx += tile) {
    g.viewport(0, 0, tile, tile); g.uniform2f(off, tx, ty); g.drawArrays(g.TRIANGLES, 0, 3); g.finish();
    x.drawImage(c, tx, h - ty - tile);
    await new Promise((r) => setTimeout(r));
  }
  return out.toDataURL('image/png');
}
