#!/usr/bin/env node

/**
 * Test script to verify masking pipeline fixes via API endpoint
 * Calls the actual Next.js API route to test masking functionality
 */

const fs = require('fs');
const path = require('path');

async function testMaskingAPI() {
  console.log('🧪 Testing Ghost Mannequin Masking API v2.1');
  console.log('=' .repeat(60));
  
  try {
    // Check if test image exists
    const testImagePath = path.join(__dirname, 'Input', 'hemd.jpg');
    
    if (!fs.existsSync(testImagePath)) {
      console.error('❌ Test image not found:', testImagePath);
      console.log('📁 Available files in Input directory:');
      if (fs.existsSync(path.join(__dirname, 'Input'))) {
        const files = fs.readdirSync(path.join(__dirname, 'Input'));
        files.forEach(file => console.log('  -', file));
      }
      return;
    }
    
    console.log('✅ Test image found:', testImagePath);
    
    // Convert to base64 data URL
    const imageBuffer = fs.readFileSync(testImagePath);
    const base64Image = imageBuffer.toString('base64');
    const dataUrl = `data:image/jpeg;base64,${base64Image}`;
    
    console.log('📸 Image converted to base64, size:', Math.round(base64Image.length / 1024), 'KB');
    
    // Create test payload
    const payload = {
      aOnModelUrl: dataUrl,
      bFlatlayUrl: dataUrl, // Using same image for both A and B for testing
      flatlay: true
    };
    
    console.log('🚀 Calling masking API endpoint...');
    const startTime = Date.now();
    
    // Call the API endpoint
    const response = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload)
    });
    
    const duration = Date.now() - startTime;
    console.log('⏱️  API call duration:', duration, 'ms');
    
    if (!response.ok) {
      console.error('❌ API call failed with status:', response.status);
      const errorText = await response.text();
      console.error('Error response:', errorText);
      return;
    }
    
    const responseData = await response.json();
    
    console.log('\n📊 Test Results:');
    console.log('📋 Status:', responseData.status);
    
    if (responseData.status === 'completed') {
      console.log('✅ Masking pipeline completed successfully!');
      
      // Check masking artifacts
      if (responseData.artifacts) {
        console.log('\n🎭 Masking Artifacts Generated:');
        console.log('- Person removal mask:', !!responseData.artifacts.a_personless_url);
        console.log('- Skin detection mask:', !!responseData.artifacts.a_skin_mask_url);
        console.log('- Refined silhouette:', !!responseData.artifacts.refined_silhouette_url);
        console.log('- Polygon count:', responseData.artifacts.polygons?.length || 0);
        
        if (responseData.artifacts.metrics) {
          console.log('\n📈 Quality Metrics:');
          console.log('- Symmetry:', Math.round((responseData.artifacts.metrics.symmetry || 0) * 100) + '%');
          console.log('- Edge roughness:', (responseData.artifacts.metrics.edge_roughness_px || 0) + 'px');
          console.log('- Shoulder ratio:', responseData.artifacts.metrics.shoulder_width_ratio || 0);
          console.log('- Skin percentage:', Math.round((responseData.artifacts.metrics.skin_pct || 0) * 100) + '%');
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
      
      // Check for timing information
      if (responseData.timings) {
        console.log('\n⏱️  Stage Timings:');
        Object.entries(responseData.timings).forEach(([stage, time]) => {
          console.log(`- ${stage}: ${time}ms`);
        });
      }
      
    } else if (responseData.status === 'error') {
      console.log('❌ Pipeline failed');
      console.log('Error:', responseData.error || 'Unknown error');
      
      if (responseData.details) {
        console.log('\n🔍 Error Details:');
        console.log(JSON.stringify(responseData.details, null, 2));
      }
    } else {
      console.log('⚠️  Unexpected status:', responseData.status);
      console.log('Response:', JSON.stringify(responseData, null, 2));
    }
    
  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
    
    if (error.code === 'ECONNREFUSED') {
      console.error('🔗 Cannot connect to development server');
      console.error('Make sure to run: npm run dev');
    }
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('🏁 Masking API test complete');
}

// Run the test
testMaskingAPI().catch(console.error);