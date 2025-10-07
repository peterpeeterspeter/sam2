/**
 * HEMD Pipeline Debug - Capture Exact Error
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import fetch from 'node-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🔍 HEMD Pipeline Debug - Error Capture\n');

async function testHEMDDebugError() {
  try {
    // Load HEMD images
    const inputDir = join(__dirname, 'Input', 'resized');
    const aImagePath = join(inputDir, 'hemdNathalie-small.jpg');
    const bImagePath = join(inputDir, 'hemd-small.jpg');
    
    const aImageBuffer = fs.readFileSync(aImagePath);
    const bImageBuffer = fs.readFileSync(bImagePath);
    
    const aImageBase64 = `data:image/jpeg;base64,${aImageBuffer.toString('base64')}`;
    const bImageBase64 = `data:image/jpeg;base64,${bImageBuffer.toString('base64')}`;
    
    console.log('📸 HEMD images loaded');
    console.log(`   A: ${(aImageBuffer.length / 1024).toFixed(1)}KB`);
    console.log(`   B: ${(bImageBuffer.length / 1024).toFixed(1)}KB\n`);
    
    // API request to capture error details
    const requestBody = {
      aOnModelUrl: aImageBase64,
      bFlatlayUrl: bImageBase64,
      config: {
        qualityGateOverride: true,  // Skip quality gates to focus on segmentation error
        enhancedAlgorithms: true
      }
    };
    
    console.log('🚀 Running pipeline to capture segmentation error...\n');
    
    const startTime = Date.now();
    
    const response = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(requestBody),
      timeout: 120000 // 2 minute timeout
    });
    
    const totalTime = Date.now() - startTime;
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Pipeline failed completely:');
      console.error(`   Status: ${response.status} ${response.statusText}`);
      console.error(`   Response: ${errorText}`);
      return;
    }
    
    const result = await response.json();
    
    console.log(`✅ Pipeline completed in ${(totalTime / 1000).toFixed(2)}s`);
    console.log(`   Session ID: ${result.sessionId}`);
    console.log(`   Generated image: ${result.imageUrl ? 'Present' : 'Missing'}`);
    
    // Check server logs for the specific error
    console.log('\n⚠️  Check server console for error details:');
    console.log('   Look for: "[GhostAPI] ❌ Real SAM v2 segmentation failed:"');
    console.log('   This will show the exact error causing fallback to analytical polygons');
    
    if (result.imageUrl) {
      // Save the result for analysis
      const outputPath = join(__dirname, 'hemd-debug-result.png');
      const base64Data = result.imageUrl.split(',')[1];
      fs.writeFileSync(outputPath, base64Data, 'base64');
      console.log(`\n💾 Result saved: ${outputPath}`);
      console.log('   Examine this to confirm if it shows real HEMD patterns or generic garment');
    }
    
    return result;
    
  } catch (error) {
    console.error('❌ Debug test failed:');
    console.error(`   Error: ${error.message}`);
  }
}

testHEMDDebugError();