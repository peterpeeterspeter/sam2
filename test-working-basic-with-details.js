#!/usr/bin/env node

/**
 * Test the working basic mode with detailed results
 */

console.log('🔍 DETAILED BASIC MODE TEST WITH GEMINI FIXED');
console.log('═'.repeat(60));

const fs = require('fs');
const path = require('path');

async function testBasicModeDetailed() {
  try {
    // Load test image
    const imagePath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    const imageBuffer = fs.readFileSync(imagePath);
    const imageBase64 = imageBuffer.toString('base64');
    
    console.log(`\n📸 TEST IMAGE:`);
    console.log(`   Path: ${imagePath}`);
    console.log(`   Size: ${Math.round(imageBuffer.length / 1024)} KB`);
    
    // Test with basic mode (which was working)
    const basicPayload = {
      imageData: `data:image/jpeg;base64,${imageBase64}`,
      options: {
        mode: 'basic',
        fallback_enabled: true
      }
    };
    
    console.log(`\n🚀 RUNNING BASIC MODE TEST...`);
    console.log('─'.repeat(40));
    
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
    
    if (!response.ok) {
      const errorText = await response.text();
      console.log(`❌ API Error: ${errorText}`);
      return;
    }
    
    const result = await response.json();
    console.log(`✅ Basic processing completed in ${processingTime}ms`);
    
    // Display all available results
    console.log(`\n📊 DETAILED RESULTS:`);
    console.log(`   Status: ${result.status}`);
    console.log(`   Processing time: ${result.processing_time_ms}ms`);
    
    // Show all result fields
    console.log(`\n🔍 ALL RESULT FIELDS:`);
    Object.keys(result).forEach(key => {
      const value = result[key];
      if (typeof value === 'object' && value !== null) {
        console.log(`   ${key}: Object with ${Object.keys(value).length} properties`);
        Object.keys(value).forEach(subKey => {
          const subValue = value[subKey];
          if (Array.isArray(subValue)) {
            console.log(`     ${subKey}: Array[${subValue.length}]`);
            if (subValue.length > 0 && subValue.length <= 3) {
              subValue.forEach((item, i) => {
                console.log(`       [${i}]: ${typeof item === 'object' ? JSON.stringify(item).substring(0, 80) + '...' : item}`);
              });
            }
          } else if (typeof subValue === 'string' && subValue.length > 100) {
            console.log(`     ${subKey}: String (${subValue.length} chars)`);
          } else {
            console.log(`     ${subKey}: ${JSON.stringify(subValue)}`);
          }
        });
      } else if (Array.isArray(value)) {
        console.log(`   ${key}: Array[${value.length}]`);
        if (value.length > 0 && value.length <= 5) {
          value.forEach((item, i) => {
            console.log(`     [${i}]: ${typeof item === 'object' ? JSON.stringify(item).substring(0, 100) + '...' : item}`);
          });
        }
      } else if (typeof value === 'string' && value.length > 100) {
        console.log(`   ${key}: String (${value.length} chars) - ${value.substring(0, 50)}...`);
      } else {
        console.log(`   ${key}: ${JSON.stringify(value)}`);
      }
    });
    
    // Test if Gemini analysis is now working
    if (result.analysis) {
      console.log(`\n🧠 GEMINI ANALYSIS WORKING:`);
      console.log(`   ✅ Garment category: ${result.analysis.garment_category}`);
      console.log(`   ✅ Closure type: ${result.analysis.closure_type}`);
      console.log(`   ✅ Neckline style: ${result.analysis.neckline_style}`);
      
      if (result.analysis.meta) {
        console.log(`   📋 Metadata:`);
        console.log(`     Schema version: ${result.analysis.meta.schema_version}`);
        console.log(`     Processing stage: ${result.analysis.meta.processing_stage}`);
      }
    } else {
      console.log(`\n⚠️ No analysis field in result - checking for alternative structures...`);
    }
    
    // Test if enrichment analysis is working
    if (result.enrichment) {
      console.log(`\n🎨 GEMINI ENRICHMENT WORKING:`);
      if (result.enrichment.color_precision) {
        console.log(`   ✅ Color analysis: ${result.enrichment.color_precision.primary_hex}`);
      }
      if (result.enrichment.fabric_behavior) {
        console.log(`   ✅ Fabric analysis: ${result.enrichment.fabric_behavior.drape_quality}`);
      }
    }
    
    console.log(`\n🎉 BASIC MODE TEST COMPLETED!`);
    console.log(`📊 Gemini API Status: ${result.analysis ? 'WORKING ✅' : 'NEEDS CHECK ⚠️'}`);
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the test
testBasicModeDetailed().catch(console.error);