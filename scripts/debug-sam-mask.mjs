// scripts/debug-sam-mask.mjs
import fs from 'node:fs/promises';
import sharp from 'sharp';
// Using built-in fetch (Node.js 18+)

const MASK_URL = process.argv[2];
if (!MASK_URL) {
  console.error('Usage: node scripts/debug-sam-mask.mjs <mask-url> [orig-image-url]');
  process.exit(1);
}
const ORIG_URL = process.argv[3] || null;

const outPrefix = `./debug-mask-${Date.now()}`;

function hist(arr, step = 16) {
  const bins = new Array(Math.ceil(256 / step)).fill(0);
  for (const v of arr) bins[Math.min(bins.length - 1, Math.floor(v / step))]++;
  return bins;
}

function otsuThreshold(arr) {
  // arr is 0..255 values
  const counts = new Array(256).fill(0);
  for (const v of arr) counts[v]++;
  const total = arr.length;
  let sum = 0; for (let t = 0; t < 256; t++) sum += t * counts[t];
  let sumB = 0, wB = 0, maxVar = 0, threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += counts[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * counts[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) { maxVar = between; threshold = t; }
  }
  return threshold;
}

function polygonFromMask(bin, w, h) {
  // Marching-squares-ish border follow (outer only, largest component)
  // Label components via BFS
  const visited = new Uint8Array(w * h);
  const comps = [];
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  for (let y=0;y<h;y++){
    for (let x=0;x<w;x++){
      const idx=y*w+x;
      if (bin[idx]===1 && visited[idx]===0){
        const q=[idx];
        visited[idx]=1;
        let minX=Infinity,minY=Infinity,maxX=-1,maxY=-1;
        const pixels=[];
        while(q.length){
          const p=q.pop();
          pixels.push(p);
          const px=p%w, py=(p/ w)|0;
          if (px<minX) minX=px; if (px>maxX) maxX=px;
          if (py<minY) minY=py; if (py>maxY) maxY=py;
          for (const [dx,dy] of dirs){
            const nx=px+dx, ny=py+dy;
            if (nx>=0&&nx<w&&ny>=0&&ny<h){
              const ni=ny*w+nx;
              if (bin[ni]===1 && visited[ni]===0){ visited[ni]=1; q.push(ni); }
            }
          }
        }
        comps.push({pixels, bbox:[minX,minY,maxX-minX+1,maxY-minY+1]});
      }
    }
  }
  if (!comps.length) return { pts: [], bbox:[0,0,0,0] };
  comps.sort((a,b)=>b.pixels.length - a.pixels.length);
  const keep = comps[0];

  // Border extraction: collect boundary pixels (any neighbor 0)
  const border=[];
  for (const p of keep.pixels){
    const x=p%w, y=(p/ w)|0;
    let edge=false;
    for (const [dx,dy] of dirs){
      const nx=x+dx, ny=y+dy;
      if (nx<0||nx>=w||ny<0||ny>=h||bin[ny*w+nx]===0){ edge=true; break; }
    }
    if (edge) border.push([x,y]);
  }
  // Very simple decimation to ~200 verts
  const step=Math.max(1, Math.floor(border.length/200));
  const pts=border.filter((_,i)=>i%step===0);
  return { pts, bbox: keep.bbox };
}

function variance(arr){
  let m=0, M2=0;
  for (let i=0;i<arr.length;i++){
    const x=arr[i]; const delta=x-m; m+=delta/(i+1); M2+=delta*(x-m);
  }
  return M2/(arr.length||1);
}

(async () => {
  console.log(`[DEBUG] Fetching mask: ${MASK_URL}`);
  const res = await fetch(MASK_URL, { headers: { 'accept': 'image/*' } });
  if (!res.ok) throw new Error(`Mask fetch failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  console.log(`[DEBUG] Mask bytes: ${buf.length}`);

  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject:true });
  const { width:w, height:h, channels:c } = info;
  console.log(`[DEBUG] Mask dims: ${w}x${h}, channels: ${c}`);

  const R=[], G=[], B=[], A=[];
  for (let i=0;i<data.length;i+=c){
    R.push(data[i]);
    if (c>1) G.push(data[i+1]);
    if (c>2) B.push(data[i+2]);
    if (c>3) A.push(data[i+3]);
  }
  const aVar = A.length ? variance(A) : 0;
  const rVar = variance(R);
  console.log(`[DEBUG] Channel variances: R=${rVar.toFixed(2)}, A=${aVar.toFixed(2)}`);
  
  const useAlpha = A.length && aVar > 50;          // alpha actually varies
  const base = useAlpha ? A : R;                   // pick channel
  
  // Debug: check actual pixel distribution  
  let min = 255, max = 0;
  let zeros = 0, nonZeros = 0;
  const valueCounts = {};
  
  for (const v of base) {
    if (v < min) min = v;
    if (v > max) max = v;
    if (v === 0) zeros++; else nonZeros++;
    valueCounts[v] = (valueCounts[v] || 0) + 1;
  }
  
  const uniqueValues = Object.keys(valueCounts).map(Number).sort((a,b) => a-b).slice(0,20);
  const pixelStats = { min, max, zeros, nonZeros, values: uniqueValues };
  console.log(`[DEBUG] Pixels: min=${pixelStats.min}, max=${pixelStats.max}, zeros=${pixelStats.zeros}, nonZeros=${pixelStats.nonZeros}`);
  console.log(`[DEBUG] Unique values (first 20): [${pixelStats.values.join(', ')}]`);
  
  const thr = otsuThreshold(base);
  let bin = new Uint8Array(w*h);
  let ones=0;
  let debugCount = 0;
  for (let i=0;i<base.length;i++){ 
    const v=base[i]; 
    const b = v>thr ? 1:0; 
    bin[i]=b; 
    ones+=b;
    if (debugCount < 10 && v > 0) {
      console.log(`[DEBUG] Pixel ${i}: value=${v}, threshold=${thr}, binary=${b}`);
      debugCount++;
    }
  }
  console.log(`[DEBUG] After threshold: ones=${ones}, w*h=${w*h}`);
  const coverage = (ones/(w*h))*100;

  // auto-invert if insane coverage
  let inverted=false;
  if (coverage > 98 || coverage < 2) {
    for (let i=0;i<bin.length;i++) bin[i] = bin[i]^1;
    inverted=true;
    ones = bin.reduce((a,b)=>a+b,0);
  }

  console.log(`[DEBUG] Channel=${useAlpha?'alpha':'red'} thr=${thr} coverage=${(ones/(w*h)*100).toFixed(2)}% inverted=${inverted}`);

  // Write debug PNGs
  await sharp(Buffer.from(data), { raw:{width:w,height:h,channels:c}})
    .png().toFile(`${outPrefix}-raw.png`);
  // Write binarized alpha/red as grayscale
  const gray = Buffer.alloc(w*h);
  for (let i=0;i<gray.length;i++) gray[i] = bin[i] ? 255 : 0;
  await sharp(gray, { raw:{width:w,height:h,channels:1}}).png().toFile(`${outPrefix}-bin.png`);

  // Polygon extraction (largest component)
  const poly = polygonFromMask(bin, w, h);
  console.log(`[DEBUG] Polygon verts=${poly.pts.length} bbox=${poly.bbox.join(',')}`);

  // Optional overlay
  if (ORIG_URL) {
    const origRes = await fetch(ORIG_URL);
    const obuf = Buffer.from(await origRes.arrayBuffer());
    const canvas = sharp(obuf).resize({ width:w }); // match dims for simple overlay
    const overlay = Buffer.alloc(w*h*4,0);
    // draw red dots on polygon
    for (const [x,y] of poly.pts) {
      const idx=(y*w+x)*4;
      overlay[idx]=255; // R
      overlay[idx+3]=255; // A
    }
    const out = await canvas.composite([{ input: overlay, raw:{width:w,height:h,channels:4}}]).png().toBuffer();
    await fs.writeFile(`${outPrefix}-overlay.png`, out);
    console.log(`[DEBUG] Wrote ${outPrefix}-overlay.png`);
  }

  console.log(`[DEBUG] Files written:`);
  console.log(`  ${outPrefix}-raw.png`);
  console.log(`  ${outPrefix}-bin.png`);
  if (ORIG_URL) console.log(`  ${outPrefix}-overlay.png`);
})();