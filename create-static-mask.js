/**
 * Create Static Masks for Testing
 * 
 * Bypass expensive SAM processing by creating reusable mask files
 */

import fs from 'fs';
import { createCanvas } from 'canvas';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🎭 Creating Static Test Masks\n');

// Create a simple garment mask (shirt shape)
function createGarmentMask(width = 512, height = 512) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  
  // Fill with black background
  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, width, height);
  
  // Draw white garment shape (basic shirt)
  ctx.fillStyle = 'white';
  
  // Body rectangle
  const bodyWidth = width * 0.6;
  const bodyHeight = height * 0.6;
  const bodyX = (width - bodyWidth) / 2;
  const bodyY = height * 0.3;
  
  ctx.fillRect(bodyX, bodyY, bodyWidth, bodyHeight);
  
  // Sleeves
  const sleeveWidth = width * 0.3;
  const sleeveHeight = height * 0.25;
  const sleeveY = bodyY + 20;
  
  // Left sleeve
  ctx.fillRect(bodyX - sleeveWidth * 0.7, sleeveY, sleeveWidth, sleeveHeight);
  
  // Right sleeve  
  ctx.fillRect(bodyX + bodyWidth - sleeveWidth * 0.3, sleeveY, sleeveWidth, sleeveHeight);
  
  // Neckline (black circle to create hole)
  ctx.fillStyle = 'black';
  const neckX = width / 2;
  const neckY = bodyY + 30;
  const neckRadius = 40;
  
  ctx.beginPath();
  ctx.arc(neckX, neckY, neckRadius, 0, 2 * Math.PI);
  ctx.fill();
  
  return canvas.toBuffer('image/png');
}

// Create polygon data for the mask
function createPolygonData() {
  return [{
    vertices: [
      [100, 150], [200, 140], [350, 150], [400, 200],
      [420, 300], [400, 400], [350, 450], [300, 460],
      [200, 460], [150, 450], [100, 400], [80, 300], [90, 200]
    ],
    holes: [
      // Neckline hole
      [[220, 180], [280, 180], [290, 220], [280, 240], [220, 240], [210, 220]]
    ]
  }];
}

// Save mask files
async function saveMasks() {
  try {
    // Create masks directory if it doesn't exist
    const masksDir = join(__dirname, 'static-masks');
    if (!fs.existsSync(masksDir)) {
      fs.mkdirSync(masksDir);
    }
    
    // Create and save mask image
    const maskBuffer = createGarmentMask();
    const maskPath = join(masksDir, 'hemd-garment-mask.png');
    fs.writeFileSync(maskPath, maskBuffer);
    
    console.log(`✅ Saved mask image: ${maskPath}`);
    console.log(`   Size: ${(maskBuffer.length / 1024).toFixed(1)}KB`);
    
    // Create and save polygon data
    const polygonData = createPolygonData();
    const polygonPath = join(masksDir, 'hemd-garment-polygons.json');
    fs.writeFileSync(polygonPath, JSON.stringify({
      polygons: polygonData,
      metadata: {
        created: new Date().toISOString(),
        source: 'static-generation',
        garment_type: 'hemd-shirt',
        image_size: { width: 512, height: 512 }
      }
    }, null, 2));
    
    console.log(`✅ Saved polygon data: ${polygonPath}`);
    
    // Create data URL version for direct use
    const maskDataUrl = `data:image/png;base64,${maskBuffer.toString('base64')}`;
    const dataUrlPath = join(masksDir, 'hemd-garment-mask-dataurl.txt');
    fs.writeFileSync(dataUrlPath, maskDataUrl);
    
    console.log(`✅ Saved data URL: ${dataUrlPath}`);
    console.log(`   Data URL length: ${maskDataUrl.length} chars`);
    
    console.log('\n🎉 Static masks created successfully!');
    console.log('\nUsage:');
    console.log(`1. Use mask image: ${maskPath}`);
    console.log(`2. Use polygon data: ${polygonPath}`);
    console.log(`3. Use data URL: ${dataUrlPath}`);
    
    return {
      maskPath,
      polygonPath,
      dataUrlPath,
      maskDataUrl
    };
    
  } catch (error) {
    console.error('❌ Failed to create masks:', error);
    throw error;
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  saveMasks().catch(console.error);
}

export { createGarmentMask, createPolygonData, saveMasks };