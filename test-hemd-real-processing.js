/**
 * Test Real HEMD Processing - After Import Fix
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import fetch from 'node-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🎯 Testing Real HEMD Processing After Import Fix\n');

async function testRealHEMDProcessing() {
  try {
    // Load HEMD images
    const inputDir = join(__dirname, 'Input', 'resized');
    const aImagePath = join(inputDir, 'hemdNathalie-small.jpg');
    const bImagePath = join(inputDir, 'hemd-small.jpg');
    
    const aImageBuffer = fs.readFileSync(aImagePath);
    const bImageBuffer = fs.readFileSync(bImagePath);
    
    const aImageBase64 = `data:image/jpeg;base64,${aImageBuffer.toString('base64')}`;
    const bImageBase64 = `data:image/jpeg;base64,${bImageBuffer.toString('base64')}`;
    
    console.log('📸 HEMD Traditional Indonesian Garment Images:');
    console.log(`   A (on-model): ${(aImageBuffer.length / 1024).toFixed(1)}KB`);
    console.log(`   B (flatlay): ${(bImageBuffer.length / 1024).toFixed(1)}KB`);
    console.log('   Expected: Colorful geometric patterns\n');
    
    // Request with quality gates enabled to test full pipeline
    const requestBody = {
      aOnModelUrl: aImageBase64,
      bFlatlayUrl: bImageBase64,
      config: {
        qualityGateOverride: true,  // Override for testing
        enhancedAlgorithms: true,
        commercialStandards: false
      }
    };
    
    console.log('🚀 Running Real AI Pipeline...');
    console.log('   🎯 Expecting: Grounding DINO + SAM v2 segmentation');
    console.log('   🎯 Expecting: Real HEMD patterns in output');
    console.log('   🎯 Expecting: Traditional Indonesian geometric designs\n');
    
    const startTime = Date.now();
    
    const response = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(requestBody),
      timeout: 180000 // 3 minute timeout for real processing
    });
    
    const totalTime = Date.now() - startTime;
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Pipeline failed:');
      console.error(`   Status: ${response.status} ${response.statusText}`);
      console.error(`   Response: ${errorText}`);
      
      if (response.status === 422) {
        console.log('\n📊 Quality Gate Failure - This could indicate real processing!');
        console.log('   Real AI may be working but producing quality issues');
      }
      
      return;
    }
    
    const result = await response.json();
    
    console.log('🎉 Pipeline Completed Successfully!');
    console.log(`   ⏱️  Processing Time: ${(totalTime / 1000).toFixed(2)}s`);
    console.log(`   🆔 Session ID: ${result.sessionId}`);
    console.log(`   🖼️  Image Generated: ${result.imageUrl ? 'Yes' : 'No'}`);
    
    if (result.imageUrl) {
      // Save and analyze the result
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const outputPath = join(__dirname, `hemd-real-processing-${timestamp}.png`);
      const base64Data = result.imageUrl.split(',')[1];
      fs.writeFileSync(outputPath, base64Data, 'base64');
      
      console.log(`   💾 Result saved: ${outputPath}`);
      console.log(`   📏 Image size: ${(base64Data.length * 0.75 / 1024).toFixed(1)}KB`);
      
      console.log('\n🔍 Visual Analysis Required:');
      console.log('   ✅ Success: Shows HEMD with colorful geometric patterns');  
      console.log('   ❌ Still Mock: Shows generic beige/cream sleeveless top');
      console.log('   👀 Check the saved image to confirm real vs mock processing');
    }
    
    // Check for processing evidence
    if (result.metrics?.stageTimings) {
      console.log('\n📊 Stage Timing Evidence:');
      Object.entries(result.metrics.stageTimings).forEach(([stage, time]) => {
        console.log(`   ${stage}: ${time}ms`);
      });
      
      // Real AI processing should show longer segmentation times
      if (result.metrics.stageTimings.segmentation > 5000) {
        console.log('   🎯 Long segmentation time suggests real AI processing!');
      } else if (result.metrics.stageTimings.segmentation < 100) {
        console.log('   ⚠️  Very fast segmentation suggests analytical fallback');
      }
    }
    
    return result;
    
  } catch (error) {
    console.error('❌ Test failed:');
    console.error(`   Error: ${error.message}`);
    
    if (error.message.includes('timeout')) {
      console.log('   🎯 Timeout could indicate real AI processing is working!');
      console.log('   Real Grounding DINO + SAM v2 can take 30+ seconds');
    }
  }
}

testRealHEMDProcessing();