#!/usr/bin/env node

/**
 * End-to-End Ghost Mannequin Pipeline Test
 * Processes a real garment from Input folder through complete pipeline
 */

const fs = require('fs').promises;
const path = require('path');

async function runEndToEndPipeline() {
  console.log('🚀 Ghost Mannequin Pipeline - End-to-End Test');
  console.log('==============================================');
  
  try {
    // Use a clean garment image
    const garmentPath = '/Users/Peter/ghost claude code/Input/singlet P.JPG';
    const exists = await fs.access(garmentPath).then(() => true).catch(() => false);
    
    if (!exists) {
      console.log('❌ Garment image not found at:', garmentPath);
      console.log('Available images:');
      const files = await fs.readdir('/Users/Peter/ghost claude code/Input');
      files.filter(f => f.match(/\.(jpg|jpeg|png)$/i)).forEach(f => console.log(`  - ${f}`));
      return;
    }

    // Read and convert to base64
    const imageBuffer = await fs.readFile(garmentPath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    
    console.log(`✅ Selected garment: ${path.basename(garmentPath)}`);
    console.log(`📊 Image size: ${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`);
    console.log(`🔧 Pipeline configuration:`);
    console.log(`   - Quality gates: RELAXED (for testing)`);
    console.log(`   - Static cache: DISABLED (force real SAM)`);
    console.log(`   - Person scrub: ENABLED`);
    console.log(`   - Memory management: ENABLED`);
    console.log(`🚀 Starting complete Ghost Mannequin pipeline...`);
    console.log('');
    
    const startTime = Date.now();
    
    const response = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        flatlay: base64Image,
        onModel: base64Image, // Use same image for both A/B
        options: { 
          safetyPreScrub: {
            enabled: true
          }
        }
      })
    });
    
    const processingTime = Date.now() - startTime;
    const result = await response.json();
    
    console.log('📊 PIPELINE RESULTS');
    console.log('==================');
    console.log(`Status: ${response.status} ${response.status === 200 ? '✅ SUCCESS' : '❌ FAILED'}`);
    console.log(`Processing time: ${(processingTime / 1000).toFixed(1)}s`);
    
    if (response.status === 200) {
      console.log('\n🎯 GENERATED OUTPUTS:');
      console.log('--------------------');
      
      // Polygons
      if (result.polygons && result.polygons.length > 0) {
        console.log(`📐 Polygons generated: ${result.polygons.length}`);
        result.polygons.forEach((poly, i) => {
          console.log(`   ${i+1}. ${poly.name}:`);
          console.log(`      - Points: ${poly.pts.length}`);
          console.log(`      - Type: ${poly.isHole ? 'HOLE' : 'SOLID'}`);
          console.log(`      - Source: ${poly.source || 'SAM v2'}`);
        });
      } else {
        console.log('📐 No polygons generated');
      }
      
      // Masks
      if (result.masks) {
        console.log('\n🎨 GENERATED MASKS:');
        Object.entries(result.masks).forEach(([key, url]) => {
          if (typeof url === 'string' && url.startsWith('data:')) {
            console.log(`   ${key}: ${url.substring(0, 50)}...`);
          }
        });
      }
      
      // Quality Metrics
      if (result.metrics) {
        console.log('\n📏 QUALITY METRICS:');
        if (result.metrics.symmetry !== undefined) {
          console.log(`   Symmetry: ${(result.metrics.symmetry * 100).toFixed(1)}%`);
        }
        if (result.metrics.edge_roughness_px !== undefined) {
          console.log(`   Edge roughness: ${result.metrics.edge_roughness_px.toFixed(1)}px`);
        }
        if (result.metrics.shoulder_width_ratio !== undefined) {
          console.log(`   Shoulder width ratio: ${result.metrics.shoulder_width_ratio.toFixed(3)}`);
        }
        if (result.metrics.neck_inner_ratio !== undefined) {
          console.log(`   Neck inner ratio: ${result.metrics.neck_inner_ratio.toFixed(3)}`);
        }
        if (result.metrics.qualityScore !== undefined) {
          console.log(`   Quality score: ${(result.metrics.qualityScore * 100).toFixed(1)}%`);
        }
        if (result.metrics.qualityDetails) {
          console.log('   Quality breakdown:');
          console.log(`     Visual: ${(result.metrics.qualityDetails.visualScore * 100).toFixed(1)}%`);
          console.log(`     Geometric: ${(result.metrics.qualityDetails.geometricScore * 100).toFixed(1)}%`);
          console.log(`     Technical: ${(result.metrics.qualityDetails.technicalScore * 100).toFixed(1)}%`);
          console.log(`     Commercial: ${(result.metrics.qualityDetails.commercialScore * 100).toFixed(1)}%`);
          console.log(`     Commercial acceptable: ${result.metrics.qualityDetails.commercialAcceptability}`);
          if (result.metrics.qualityDetails.recommendations.length > 0) {
            console.log(`     Recommendations: ${result.metrics.qualityDetails.recommendations.join(', ')}`);
          }
        }
        if (result.metrics.skinPct !== undefined) {
          console.log(`   Skin percentage: ${result.metrics.skinPct.toFixed(1)}%`);
        }
      }
      
      // Processing stages
      if (result.processingTime) {
        console.log(`\n⏱️  Total processing: ${result.processingTime}ms`);
      }
      
      // Export results
      const outputPath = `/Users/Peter/ghost claude code/pipeline-result-${Date.now()}.json`;
      await fs.writeFile(outputPath, JSON.stringify(result, null, 2));
      console.log(`\n💾 Full results exported to: ${path.basename(outputPath)}`);
      
    } else {
      console.log('\n❌ PIPELINE FAILED:');
      console.log('------------------');
      console.log(`Error: ${result.error}`);
      console.log(`Details: ${result.details}`);
      
      if (result.suggestion) {
        console.log(`Suggestion: ${result.suggestion}`);
      }
    }
    
  } catch (error) {
    console.error('💥 Pipeline test failed:', error.message);
  }
}

runEndToEndPipeline().catch(console.error);