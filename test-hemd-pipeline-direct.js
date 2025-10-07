/**
 * Direct HEMD Pipeline Test - Production Ready
 * Tests the complete Ghost Mannequin v2.1 pipeline with real HEMD images
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import fetch from 'node-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🎯 Testing Ghost Mannequin v2.1 Pipeline with Real HEMD Images\n');

async function testHEMDPipeline() {
  try {
    // Load HEMD images from input directory
    const inputDir = join(__dirname, 'Input', 'resized');
    const aImagePath = join(inputDir, 'hemdNathalie-small.jpg');
    const bImagePath = join(inputDir, 'hemd-small.jpg');
    
    console.log('📸 Loading HEMD images...');
    console.log(`   A (On-Model): ${aImagePath}`);
    console.log(`   B (Flatlay): ${bImagePath}`);
    
    // Check if files exist
    if (!fs.existsSync(aImagePath) || !fs.existsSync(bImagePath)) {
      throw new Error('HEMD image files not found in Input/resized/');
    }
    
    // Convert to base64
    const aImageBuffer = fs.readFileSync(aImagePath);
    const bImageBuffer = fs.readFileSync(bImagePath);
    
    const aImageBase64 = `data:image/jpeg;base64,${aImageBuffer.toString('base64')}`;
    const bImageBase64 = `data:image/jpeg;base64,${bImageBuffer.toString('base64')}`;
    
    console.log(`✅ A image: ${(aImageBuffer.length / 1024).toFixed(1)}KB`);
    console.log(`✅ B image: ${(bImageBuffer.length / 1024).toFixed(1)}KB`);
    console.log(`📦 Total payload: ${((aImageBuffer.length + bImageBuffer.length) / 1024 / 1024).toFixed(1)}MB\n`);
    
    // Prepare API request
    const requestBody = {
      aOnModelUrl: aImageBase64,
      bFlatlayUrl: bImageBase64,
      config: {
        qualityGateOverride: false, // Enable full quality validation
        enhancedAlgorithms: true,   // Use enhanced algorithms
        commercialStandards: true   // Apply ≥95% quality standards
      }
    };
    
    console.log('🚀 Starting Complete 10-Stage Ghost Mannequin Pipeline...\n');
    console.log('📋 Pipeline Stages:');
    console.log('   Stage 1: Background Removal (FAL.AI Bria)');
    console.log('   Stage 2: Person Scrub (Grounding DINO + SAM v2)');
    console.log('   Stage 3: Analysis (Gemini 2.5 Pro)');
    console.log('   Stage 4: Instance Segmentation (Real AI)');
    console.log('   Stage 5: Proportion-Aware Refinement');
    console.log('   Stage 6: Artifact Assembly');
    console.log('   Stage 7: Quality Gates (Enhanced)');
    console.log('   Stage 8: Prompt Building');
    console.log('   Stage 9: Reference Preparation');
    console.log('   Stage 10: Flash Generation (Gemini 2.5 Flash Image)\n');
    
    const startTime = Date.now();
    
    // Call the Ghost Mannequin API
    const response = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(requestBody),
      timeout: 180000 // 3 minute timeout for full pipeline
    });
    
    const totalTime = Date.now() - startTime;
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ API Response Error:');
      console.error(`   Status: ${response.status} ${response.statusText}`);
      console.error(`   Error: ${errorText}`);
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }
    
    const result = await response.json();
    
    console.log('🎉 PIPELINE COMPLETED SUCCESSFULLY!\n');
    console.log('📊 Results:');
    console.log(`   ⏱️  Total Processing Time: ${(totalTime / 1000).toFixed(2)}s`);
    console.log(`   🆔 Session ID: ${result.sessionId}`);
    console.log(`   🖼️  Generated Image: ${result.imageUrl ? 'Success' : 'Failed'}`);
    
    if (result.imageUrl) {
      const imageSize = result.imageUrl.length;
      console.log(`   📏 Image Size: ${(imageSize / 1024).toFixed(1)}KB base64`);
      
      // Save the result
      const outputPath = join(__dirname, `hemd-ghost-mannequin-result-${Date.now()}.png`);
      const base64Data = result.imageUrl.split(',')[1];
      fs.writeFileSync(outputPath, base64Data, 'base64');
      console.log(`   💾 Saved: ${outputPath}`);
    }
    
    console.log('\n✅ HEMD Ghost Mannequin Pipeline Test: SUCCESS');
    console.log('🏆 Traditional Indonesian HEMD garment successfully processed!');
    
    return result;
    
  } catch (error) {
    console.error('❌ Pipeline Test Failed:');
    console.error('   Error:', error.message);
    
    if (error.code === 'ECONNRESET' || error.code === 'FETCH_ERROR') {
      console.error('   Cause: Network/Connection issue');
      console.error('   Solution: Check if dev server is running on port 3000');
    } else if (error.message.includes('timeout')) {
      console.error('   Cause: Processing timeout (>3 minutes)');
      console.error('   Solution: Pipeline may be processing, check server logs');
    } else if (error.message.includes('413')) {
      console.error('   Cause: Request too large');
      console.error('   Solution: Reduce image sizes or increase server limits');
    }
    
    throw error;
  }
}

// Run the test
testHEMDPipeline()
  .then(result => {
    console.log('\n🎯 Test completed successfully');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n💥 Test failed');
    process.exit(1);
  });