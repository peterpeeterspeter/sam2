#!/usr/bin/env node

const fs = require('fs');

async function testMaskingOnly() {
  console.log('🎭 Testing MASKING ONLY');
  console.log('=======================');
  
  // Read input image
  const inputPath = './Input/hemd.jpg';
  const imageBuffer = fs.readFileSync(inputPath);
  const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
  
  console.log(`✅ Input: ${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`);
  
  try {
    const response = await fetch('http://localhost:3001/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        aOnModelUrl: base64Image,
        bFlatlayUrl: base64Image,
        config: {
          skipPersonScrub: true,
          enableFlashGeneration: false,
          debugMode: true
        }
      })
    });

    if (!response.ok) {
      console.error(`❌ API Error: ${response.status} ${response.statusText}`);
      return;
    }

    const result = await response.json();
    
    console.log('\n📋 MASKING RESULTS:');
    console.log('==================');
    console.log(`Success: ${result.success}`);
    
    if (result.polygons) {
      console.log(`\n🔺 POLYGONS: ${result.polygons.length} generated`);
      result.polygons.forEach((poly, i) => {
        console.log(`  Polygon ${i}: ${poly.vertices} vertices, area: ${poly.area}px²`);
      });
    }
    
    if (result.refinedSilhouetteUrl) {
      console.log(`\n🎭 SILHOUETTE MASK:`);
      console.log(`Type: ${result.refinedSilhouetteUrl.startsWith('data:') ? 'Base64' : 'URL'}`);
      console.log(`Size: ${(result.refinedSilhouetteUrl.length / 1024).toFixed(1)}KB`);
      
      // Save mask
      if (result.refinedSilhouetteUrl.startsWith('data:image/')) {
        const base64Data = result.refinedSilhouetteUrl.split(',')[1];
        const maskPath = `./debug-mask-${Date.now()}.png`;
        fs.writeFileSync(maskPath, base64Data, 'base64');
        console.log(`✅ Saved mask: ${maskPath}`);
      }
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testMaskingOnly();