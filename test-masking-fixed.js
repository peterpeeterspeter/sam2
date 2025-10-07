#!/usr/bin/env node

/**
 * Test script to verify masking pipeline fixes
 * Tests the core masking functionality after TypeScript error fixes
 */

const fs = require('fs');
const path = require('path');

// Import the Ghost API route handler
const { POST } = require('./app/api/ghost/route.ts');

async function testMaskingPipeline() {
  console.log('🧪 Testing Ghost Mannequin Masking Pipeline v2.1');
  console.log('=' .repeat(60));
  
  try {
    // Use the hemd test image
    const testImagePath = path.join(__dirname, 'Input', 'hemd.png');
    
    if (!fs.existsSync(testImagePath)) {
      console.error('❌ Test image not found:', testImagePath);
      return;
    }
    
    console.log('✅ Test image found:', testImagePath);
    
    // Convert to base64 data URL
    const imageBuffer = fs.readFileSync(testImagePath);
    const base64Image = imageBuffer.toString('base64');
    const dataUrl = `data:image/png;base64,${base64Image}`;
    
    console.log('📸 Image converted to base64, size:', Math.round(base64Image.length / 1024), 'KB');
    
    // Create test request
    const testRequest = {
      json: async () => ({
        aOnModelUrl: dataUrl,
        bFlatlayUrl: dataUrl, // Using same image for both A and B for testing
        flatlay: true
      })
    };
    
    console.log('🚀 Starting masking pipeline test...');
    const startTime = Date.now();
    
    // Call the API route
    const response = await POST(testRequest);
    const responseData = await response.json();
    
    const duration = Date.now() - startTime;
    
    console.log('\n📊 Test Results:');
    console.log('⏱️  Duration:', duration, 'ms');
    console.log('📋 Status:', responseData.status);
    
    if (responseData.status === 'completed') {
      console.log('✅ Pipeline completed successfully!');
      
      // Check masking artifacts
      if (responseData.artifacts) {
        console.log('\n🎭 Masking Artifacts Generated:');
        console.log('- Person removal mask:', !!responseData.artifacts.a_personless_url);
        console.log('- Skin detection mask:', !!responseData.artifacts.a_skin_mask_url);
        console.log('- Refined silhouette:', !!responseData.artifacts.refined_silhouette_url);
        console.log('- Polygon count:', responseData.artifacts.polygons?.length || 0);
        
        if (responseData.artifacts.metrics) {
          console.log('\n📈 Quality Metrics:');
          console.log('- Symmetry:', Math.round(responseData.artifacts.metrics.symmetry * 100) + '%');
          console.log('- Edge roughness:', responseData.artifacts.metrics.edge_roughness_px + 'px');
          console.log('- Shoulder ratio:', responseData.artifacts.metrics.shoulder_width_ratio);
          console.log('- Skin percentage:', Math.round(responseData.artifacts.metrics.skin_pct * 100) + '%');
        }
      }
      
      // Check final output
      if (responseData.imageUrl) {
        console.log('\n🖼️  Final ghost mannequin image generated');
        console.log('📊 Quality score:', responseData.qualityScore || 'N/A');
        
        // Save a small sample of the output for verification
        if (responseData.imageUrl.startsWith('data:image')) {
          const outputPath = path.join(__dirname, 'test-masking-output.jpg');
          const base64Data = responseData.imageUrl.split(',')[1];
          fs.writeFileSync(outputPath, Buffer.from(base64Data, 'base64'));
          console.log('💾 Output saved to:', outputPath);
        }
      }
      
    } else {
      console.log('❌ Pipeline failed');
      console.log('Error:', responseData.error || 'Unknown error');
      
      if (responseData.debug) {
        console.log('\n🔍 Debug Info:');
        console.log(JSON.stringify(responseData.debug, null, 2));
      }
    }
    
  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
    console.error('Stack:', error.stack);
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('🏁 Masking pipeline test complete');
}

// Run the test
testMaskingPipeline().catch(console.error);