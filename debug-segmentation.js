#!/usr/bin/env node

/**
 * Debug segmentation pipeline with real jacket
 */

const fs = require('fs').promises;

async function debugSegmentation() {
  console.log('🔍 Debugging Segmentation Pipeline');
  console.log('==================================');
  
  try {
    // Use real jacket image
    const testImagePath = '/Users/Peter/ghost claude code/Input/hemd.jpg';
    const imageBuffer = await fs.readFile(testImagePath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    
    console.log(`✅ Input image: ${testImagePath}`);
    console.log(`📊 Size: ${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`);
    console.log(`🚀 Testing segmentation on port 3001...`);
    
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
          enableFlashGeneration: false, // Focus on segmentation only
          debugMode: true
        }
      })
    });
    
    console.log(`\n📊 Response Status: ${response.status}`);
    
    if (response.status === 200) {
      const result = await response.json();
      
      console.log('\n🎯 Segmentation Results:');
      console.log('========================');
      console.log(`Processing time: ${result.processingTime}ms`);
      console.log(`Polygons generated: ${result.polygons?.length || 0}`);
      
      // Check all artifacts
      if (result.artifacts) {
        console.log('\n📦 Generated Artifacts:');
        for (const [key, value] of Object.entries(result.artifacts)) {
          if (typeof value === 'string' && value.startsWith('data:image/')) {
            const base64Data = value.split(',')[1];
            const sizeKB = (Buffer.from(base64Data, 'base64').length / 1024).toFixed(1);
            console.log(`  ${key}: ${sizeKB}KB`);
            
            // Save to examine
            const outputPath = `/Users/Peter/ghost claude code/debug-${key}.${value.includes('png') ? 'png' : 'jpg'}`;
            await fs.writeFile(outputPath, Buffer.from(base64Data, 'base64'));
            console.log(`    Saved: ${outputPath}`);
          }
        }
      }
      
      if (result.polygons && result.polygons.length > 0) {
        console.log('\n🎯 Generated Polygons:');
        result.polygons.forEach((poly, i) => {
          console.log(`  ${i+1}. ${poly.name}: ${poly.pts.length} points (${poly.isHole ? 'HOLE' : 'SOLID'})`);
        });
      } else {
        console.log('\n❌ NO POLYGONS GENERATED - SEGMENTATION FAILED');
      }
      
    } else {
      const errorText = await response.text();
      console.log('❌ Pipeline Error:');
      console.log(errorText.substring(0, 500));
    }
    
  } catch (error) {
    console.error('❌ Debug failed:', error.message);
  }
}

debugSegmentation().catch(console.error);