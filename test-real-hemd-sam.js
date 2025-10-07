#!/usr/bin/env node

/**
 * Test Real HEMD Image with SAM Processing - Show Actual Mask Output
 */

const fs = require('fs').promises;
const path = require('path');

async function testRealHEMD() {
  console.log('🧪 Testing Real HEMD Image with SAM Processing');
  console.log('===============================================');
  
  try {
    // Check for HEMD image
    const hemdPath = '/Users/Peter/ghost claude code/Input/hemd.jpg';
    const exists = await fs.access(hemdPath).then(() => true).catch(() => false);
    
    if (!exists) {
      console.log('❌ HEMD image not found at:', hemdPath);
      return;
    }

    // Read and convert to base64
    const imageBuffer = await fs.readFile(hemdPath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    
    console.log(`✅ Found HEMD image: ${hemdPath}`);
    console.log(`📊 Image size: ${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`);
    console.log(`🚀 Sending request to pipeline for real SAM processing...`);
    
    const response = await fetch('http://localhost:3001/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        aOnModelUrl: base64Image,
        bFlatlayUrl: base64Image, // Use same image for both
        config: { skipPersonScrub: true }
      })
    });
    
    const result = await response.json();
    
    console.log('\n📊 Pipeline Response:');
    console.log('===================');
    console.log(`Status: ${response.status}`);
    
    if (response.status === 200) {
      console.log('✅ SUCCESS - Pipeline completed!');
      console.log(`Processing time: ${result.processingTime}ms`);
      console.log(`Polygons generated: ${result.polygons?.length || 0}`);
      
      if (result.polygons && result.polygons.length > 0) {
        console.log('\n🎯 Generated Polygons:');
        result.polygons.forEach((poly, i) => {
          console.log(`  ${i+1}. ${poly.name} (${poly.pts.length} points) - ${poly.isHole ? 'HOLE' : 'SOLID'}`);
        });
      }
      
      if (result.masks && result.masks.refined_silhouette_url) {
        console.log(`\n🎨 Refined silhouette mask: ${result.masks.refined_silhouette_url.substring(0, 100)}...`);
      }
      
      if (result.metrics) {
        console.log(`\n📏 Quality Metrics:`);
        console.log(`  Symmetry: ${(result.metrics.symmetry * 100).toFixed(1)}%`);
        console.log(`  Edge roughness: ${result.metrics.edge_roughness_px.toFixed(1)}px`);
        console.log(`  Shoulder width ratio: ${result.metrics.shoulder_width_ratio.toFixed(3)}`);
      }
      
    } else {
      console.log('❌ FAILED - Pipeline error:');
      console.log(`Error: ${result.error}`);
      console.log(`Details: ${result.details}`);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testRealHEMD().catch(console.error);