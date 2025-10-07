#!/usr/bin/env node

/**
 * Test AI Provider with actual image analysis
 */

console.log('🧪 TESTING AI PROVIDER WITH REAL IMAGE ANALYSIS...\n');

async function testImageAnalysis() {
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
    
    console.log(`📸 Test image loaded: ${Math.round(imageBuffer.length / 1024)} KB`);
    
    // Test basic mode API with corrected AI providers
    console.log(`\n🚀 Testing basic mode API with AI Provider system...`);
    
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
      
      // Check if AI analysis worked
      if (result.analysis) {
        console.log(`\n🧠 AI ANALYSIS SUCCESS:`);
        console.log(`   ✅ Garment category: ${result.analysis.garment_category}`);
        console.log(`   ✅ Closure type: ${result.analysis.closure_type}`);
        console.log(`   ✅ Neckline style: ${result.analysis.neckline_style}`);
        console.log(`   ✅ Sleeve config: ${result.analysis.sleeve_configuration}`);
        
        if (result.analysis.meta) {
          console.log(`   📋 Processing stage: ${result.analysis.meta.processing_stage}`);
          console.log(`   📋 Schema version: ${result.analysis.meta.schema_version}`);
        }
        
        if (result.analysis.hollow_regions) {
          console.log(`   🎯 Hollow regions: ${result.analysis.hollow_regions.length}`);
          result.analysis.hollow_regions.slice(0, 2).forEach((region, i) => {
            console.log(`     ${i+1}. ${region.region_type} - Keep hollow: ${region.keep_hollow}`);
          });
        }
        
      } else {
        console.log(`\n⚠️ No analysis field found in result`);
      }
      
      // Check enrichment
      if (result.enrichment) {
        console.log(`\n🎨 ENRICHMENT ANALYSIS SUCCESS:`);
        if (result.enrichment.color_precision) {
          console.log(`   ✅ Color: ${result.enrichment.color_precision.primary_hex}`);
          console.log(`   ✅ Temperature: ${result.enrichment.color_precision.color_temperature}`);
        }
        if (result.enrichment.fabric_behavior) {
          console.log(`   ✅ Drape: ${result.enrichment.fabric_behavior.drape_quality}`);
          console.log(`   ✅ Sheen: ${result.enrichment.fabric_behavior.surface_sheen}`);
        }
      } else {
        console.log(`\n⚠️ No enrichment field found in result`);
      }
      
      // Check other result fields
      console.log(`\n📋 OTHER RESULT FIELDS:`);
      Object.keys(result).forEach(key => {
        if (!['analysis', 'enrichment', 'status', 'processing_time_ms'].includes(key)) {
          const value = result[key];
          if (Array.isArray(value)) {
            console.log(`   ${key}: Array[${value.length}]`);
          } else if (typeof value === 'object' && value !== null) {
            console.log(`   ${key}: Object (${Object.keys(value).length} properties)`);
          } else {
            console.log(`   ${key}: ${value}`);
          }
        }
      });
      
    } else {
      const errorText = await response.text();
      console.log(`❌ API Error: ${errorText}`);
    }
    
    console.log(`\n🎉 TEST COMPLETED!`);
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the test
testImageAnalysis().catch(console.error);
