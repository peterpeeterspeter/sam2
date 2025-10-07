#!/usr/bin/env node

/**
 * Simple pipeline test to get and display results
 */

const fs = require('fs').promises;
const path = require('path');

async function getPipelineResults() {
  console.log('🔍 Testing Ghost Mannequin Pipeline - Results Viewer');
  console.log('=====================================================');
  
  try {
    // Use the same garment image
    const garmentPath = '/Users/Peter/ghost claude code/Input/singlet P.JPG';
    const imageBuffer = await fs.readFile(garmentPath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    
    console.log('📤 Sending request to pipeline...');
    
    const response = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        aOnModelUrl: base64Image,
        bFlatlayUrl: base64Image,
        config: { 
          skipPersonScrub: false
        }
      })
    });
    
    const result = await response.json();
    
    if (response.status === 200) {
      // Save the complete results
      const outputPath = `/Users/Peter/ghost claude code/singlet-pipeline-result-${Date.now()}.json`;
      await fs.writeFile(outputPath, JSON.stringify(result, null, 2));
      console.log(`✅ Results saved to: ${path.basename(outputPath)}`);
      
      // Display key information
      console.log('\n🎯 PIPELINE RESULTS SUMMARY:');
      console.log('============================');
      
      // Polygons
      if (result.polygons && result.polygons.length > 0) {
        console.log(`\n📐 POLYGONS (${result.polygons.length}):`);
        result.polygons.forEach((poly, i) => {
          console.log(`   ${i+1}. Name: "${poly.name}"`);
          console.log(`      Points: ${poly.pts.length}`);
          console.log(`      Type: ${poly.isHole ? 'HOLE' : 'SOLID'}`);
          console.log(`      Bbox: [${poly.bbox?.join(', ') || 'not set'}]`);
          console.log(`      Source: ${poly.source || 'SAM v2'}`);
        });
      }
      
      // Quality Metrics
      if (result.metrics) {
        console.log('\n📊 QUALITY METRICS:');
        console.log(`   Symmetry: ${(result.metrics.symmetry * 100).toFixed(1)}%`);
        console.log(`   Edge roughness: ${result.metrics.edge_roughness_px.toFixed(1)}px`);
        console.log(`   Shoulder width ratio: ${result.metrics.shoulder_width_ratio.toFixed(3)}`);
        console.log(`   Neck inner ratio: ${result.metrics.neck_inner_ratio.toFixed(3)}`);
      }
      
      // Masks
      if (result.masks) {
        console.log('\n🎨 GENERATED MASKS:');
        Object.entries(result.masks).forEach(([key, url]) => {
          if (typeof url === 'string') {
            if (url.startsWith('data:')) {
              console.log(`   ${key}: data URL (${url.substring(0, 50)}...)`);
            } else {
              console.log(`   ${key}: ${url}`);
            }
          }
        });
      }
      
      // Processing info
      if (result.processingTime) {
        console.log(`\n⏱️  Processing time: ${result.processingTime}ms`);
      }
      
      return outputPath;
      
    } else if (response.status === 503) {
      console.log('⚠️  Pipeline temporarily unavailable (system recovering from previous heavy processing)');
      console.log('💡 This is normal circuit breaker behavior - try again in a moment');
      return null;
    } else {
      console.log(`❌ Pipeline failed: ${response.status}`);
      console.log(`Error: ${result.error}`);
      console.log(`Details: ${result.details}`);
      return null;
    }
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
    return null;
  }
}

getPipelineResults().catch(console.error);