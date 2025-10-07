#!/usr/bin/env node

/**
 * Test fixed image processing pipeline
 */

console.log('🔧 TESTING FIXED IMAGE PROCESSING PIPELINE...\n');

async function testFixedImageProcessing() {
  try {
    // Load environment variables
    require('dotenv').config();
    
    // Load test image
    const fs = require('fs');
    const path = require('path');
    
    const imagePath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    const imageBuffer = fs.readFileSync(imagePath);
    const imageBase64 = imageBuffer.toString('base64');
    const imageUrl = `data:image/jpeg;base64,${imageBase64}`;
    
    console.log(`📸 Test image: ${Math.round(imageBuffer.length / 1024)} KB`);
    
    // Test basic mode API with fixed image processing
    console.log(`\n🚀 Testing basic mode API with fixed image processing...`);
    
    const basicPayload = {
      imageData: imageUrl,
      options: {
        mode: 'basic',
        fallback_enabled: true
      }
    };
    
    const startTime = Date.now();
    
    const response = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(basicPayload)
    });
    
    const processingTime = Date.now() - startTime;
    console.log(`📡 Response: ${response.status} (${processingTime}ms)`);
    
    if (response.ok) {
      const result = await response.json();
      console.log(`✅ API request successful!`);
      
      console.log(`\n📊 RESULTS ANALYSIS:`);
      console.log(`   Status: ${result.status}`);
      console.log(`   Processing time: ${result.processing_time_ms}ms`);
      
      // Check for image processing errors
      if (result.quality_score !== undefined) {
        console.log(`\n🎯 IMAGE PROCESSING SUCCESS:`);
        console.log(`   ✅ Quality score: ${result.quality_score}%`);
        console.log(`   ✅ No stack overflow errors detected`);
      }
      
      // Check if AI analysis worked  
      if (result.analysis) {
        console.log(`\n🧠 AI ANALYSIS SUCCESS:`);
        console.log(`   ✅ Garment category: ${result.analysis.garment_category}`);
        console.log(`   ✅ Closure type: ${result.analysis.closure_type}`);
        console.log(`   ✅ Neckline style: ${result.analysis.neckline_style}`);
      }
      
      // Check enrichment
      if (result.enrichment) {
        console.log(`\n🎨 ENRICHMENT ANALYSIS SUCCESS:`);
        if (result.enrichment.color_precision) {
          console.log(`   ✅ Color: ${result.enrichment.color_precision.primary_hex}`);
        }
      }
      
      console.log(`\n📋 ALL RESULT FIELDS:`);
      Object.keys(result).forEach(key => {
        const value = result[key];
        if (Array.isArray(value)) {
          console.log(`   ${key}: Array[${value.length}]`);
        } else if (typeof value === 'object' && value !== null) {
          console.log(`   ${key}: Object (${Object.keys(value).length} properties)`);
        } else {
          console.log(`   ${key}: ${value}`);
        }
      });
      
    } else {
      const errorText = await response.text();
      console.log(`❌ API Error: ${errorText}`);
      
      // Check if it's still the same image processing error
      if (errorText.includes('Maximum call stack size exceeded')) {
        console.log('❌ Stack overflow still present - need further debugging');
      } else if (errorText.includes('Canvas or image manipulation error')) {
        console.log('⚠️ Different image processing error - progress made!');
      }
    }
    
    console.log(`\n🎉 Fixed image processing test completed!`);
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the test
testFixedImageProcessing().catch(console.error);