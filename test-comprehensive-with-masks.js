#!/usr/bin/env node

/**
 * Comprehensive test showing all results including mask details
 */

console.log('🔍 COMPREHENSIVE GHOST MANNEQUIN PIPELINE TEST WITH MASK DETAILS');
console.log('═'.repeat(80));

const fs = require('fs');
const path = require('path');

async function runComprehensiveTest() {
  try {
    // Load test image
    const imagePath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    const imageBuffer = fs.readFileSync(imagePath);
    const imageBase64 = imageBuffer.toString('base64');
    
    console.log(`\n📸 TEST IMAGE:`);
    console.log(`   Path: ${imagePath}`);
    console.log(`   Size: ${Math.round(imageBuffer.length / 1024)} KB`);
    console.log(`   Base64 length: ${imageBase64.length} chars`);
    
    // Test 1: Enhanced pipeline with full analysis
    console.log(`\n🚀 TEST 1: ENHANCED PIPELINE WITH COMPREHENSIVE ANALYSIS`);
    console.log('─'.repeat(60));
    
    const enhancedPayload = {
      imageData: `data:image/jpeg;base64,${imageBase64}`,
      options: {
        mode: 'comprehensive',
        include_analysis: true,
        include_masks: true,
        include_profiling: true,
        fallback_enabled: true
      }
    };
    
    console.log(`📤 Sending comprehensive request...`);
    const startTime = Date.now();
    
    const enhancedResponse = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(enhancedPayload)
    });
    
    const processingTime = Date.now() - startTime;
    console.log(`📡 Response: ${enhancedResponse.status} (${processingTime}ms)`);
    
    if (!enhancedResponse.ok) {
      const errorText = await enhancedResponse.text();
      console.log(`❌ Enhanced API Error: ${errorText}`);
      return;
    }
    
    const enhancedResult = await enhancedResponse.json();
    console.log(`✅ Enhanced processing completed in ${processingTime}ms`);
    
    // Display comprehensive results
    console.log(`\n📊 COMPREHENSIVE RESULTS:`);
    console.log(`   Status: ${enhancedResult.status}`);
    console.log(`   Processing time: ${enhancedResult.processing_time_ms}ms`);
    console.log(`   Pipeline version: ${enhancedResult.pipeline_version || 'v2.1'}`);
    
    // Analysis Results
    if (enhancedResult.analysis) {
      console.log(`\n🔬 GARMENT ANALYSIS:`);
      console.log(`   Category: ${enhancedResult.analysis.garment_category}`);
      console.log(`   Closure: ${enhancedResult.analysis.closure_type}`);
      console.log(`   Neckline: ${enhancedResult.analysis.neckline_style}`);
      console.log(`   Sleeves: ${enhancedResult.analysis.sleeve_configuration}`);
      
      if (enhancedResult.analysis.labels_found) {
        console.log(`   Labels found: ${enhancedResult.analysis.labels_found.length}`);
        enhancedResult.analysis.labels_found.forEach((label, i) => {
          console.log(`     ${i+1}. ${label.type} at ${label.location} (${label.visibility})`);
        });
      }
      
      if (enhancedResult.analysis.hollow_regions) {
        console.log(`   Hollow regions: ${enhancedResult.analysis.hollow_regions.length}`);
        enhancedResult.analysis.hollow_regions.forEach((region, i) => {
          console.log(`     ${i+1}. ${region.region_type} - Keep hollow: ${region.keep_hollow}`);
          console.log(`        Inner visible: ${region.inner_visible}`);
          console.log(`        Description: ${region.inner_description}`);
        });
      }
    }
    
    // Detection Results  
    if (enhancedResult.detections) {
      console.log(`\n🎯 OBJECT DETECTIONS:`);
      console.log(`   Total detections: ${enhancedResult.detections.length}`);
      
      enhancedResult.detections.forEach((detection, i) => {
        console.log(`   ${i+1}. ${detection.label} (${(detection.confidence * 100).toFixed(1)}%)`);
        console.log(`      Box: [${detection.box.map(n => n.toFixed(3)).join(', ')}]`);
        console.log(`      Area: ${(detection.area * 100).toFixed(2)}% of image`);
      });
      
      if (enhancedResult.total_image_area) {
        console.log(`   Total coverage: ${(enhancedResult.total_image_area * 100).toFixed(1)}%`);
      }
    }
    
    // Mask Results
    if (enhancedResult.masks) {
      console.log(`\n🎭 SEGMENTATION MASKS:`);
      console.log(`   Combined mask: ${enhancedResult.masks.combined_mask ? 'Generated' : 'None'}`);
      console.log(`   Individual masks: ${enhancedResult.masks.individual_masks?.length || 0}`);
      
      if (enhancedResult.masks.individual_masks) {
        enhancedResult.masks.individual_masks.slice(0, 5).forEach((mask, i) => {
          console.log(`     Mask ${i+1}: ${mask.substring(0, 50)}...`);
        });
        
        if (enhancedResult.masks.individual_masks.length > 5) {
          console.log(`     ... and ${enhancedResult.masks.individual_masks.length - 5} more masks`);
        }
      }
    }
    
    // Polygon Analysis
    if (enhancedResult.polygons) {
      console.log(`\n📐 POLYGON ANALYSIS:`);
      console.log(`   Total polygons: ${enhancedResult.polygons.length}`);
      
      enhancedResult.polygons.forEach((poly, i) => {
        console.log(`   Polygon ${i+1}:`);
        console.log(`     Points: ${poly.points?.length || 0}`);
        console.log(`     Area: ${poly.area?.toFixed(4) || 'unknown'}`);
        console.log(`     Confidence: ${(poly.confidence * 100).toFixed(1)}%`);
        
        if (poly.contour_analysis) {
          console.log(`     Contour quality: ${poly.contour_analysis.smoothness}`);
          console.log(`     Edge definition: ${poly.contour_analysis.edge_clarity}`);
        }
      });
    }
    
    // Enrichment Data
    if (enhancedResult.enrichment) {
      console.log(`\n🎨 ENRICHMENT DATA:`);
      
      if (enhancedResult.enrichment.color_precision) {
        console.log(`   Primary color: ${enhancedResult.enrichment.color_precision.primary_hex}`);
        console.log(`   Color temp: ${enhancedResult.enrichment.color_precision.color_temperature}`);
        console.log(`   Saturation: ${enhancedResult.enrichment.color_precision.saturation_level}`);
      }
      
      if (enhancedResult.enrichment.fabric_behavior) {
        console.log(`   Drape quality: ${enhancedResult.enrichment.fabric_behavior.drape_quality}`);
        console.log(`   Surface sheen: ${enhancedResult.enrichment.fabric_behavior.surface_sheen}`);
        console.log(`   Transparency: ${enhancedResult.enrichment.fabric_behavior.transparency_level}`);
      }
      
      if (enhancedResult.enrichment.confidence_breakdown) {
        console.log(`   Analysis confidence:`);
        console.log(`     Color: ${(enhancedResult.enrichment.confidence_breakdown.color_confidence * 100).toFixed(1)}%`);
        console.log(`     Fabric: ${(enhancedResult.enrichment.confidence_breakdown.fabric_confidence * 100).toFixed(1)}%`);
        console.log(`     Overall: ${(enhancedResult.enrichment.confidence_breakdown.overall_confidence * 100).toFixed(1)}%`);
      }
    }
    
    // Performance Metrics
    if (enhancedResult.performance) {
      console.log(`\n⚡ PERFORMANCE METRICS:`);
      console.log(`   Total processing: ${enhancedResult.performance.total_time}ms`);
      console.log(`   Analysis time: ${enhancedResult.performance.analysis_time}ms`);
      console.log(`   Detection time: ${enhancedResult.performance.detection_time}ms`);
      console.log(`   Segmentation time: ${enhancedResult.performance.segmentation_time}ms`);
      console.log(`   Memory usage: ${enhancedResult.performance.memory_usage}MB`);
    }
    
    // Output Results
    if (enhancedResult.outputs) {
      console.log(`\n📤 OUTPUT RESULTS:`);
      console.log(`   Generated outputs: ${Object.keys(enhancedResult.outputs).length}`);
      
      Object.entries(enhancedResult.outputs).forEach(([key, value]) => {
        if (typeof value === 'string' && value.startsWith('data:image')) {
          console.log(`   ${key}: Image (${value.length} chars base64)`);
        } else if (typeof value === 'string' && value.startsWith('http')) {
          console.log(`   ${key}: URL - ${value}`);
        } else {
          console.log(`   ${key}: ${typeof value} - ${JSON.stringify(value).substring(0, 100)}...`);
        }
      });
    }
    
    console.log(`\n🎉 COMPREHENSIVE TEST COMPLETED SUCCESSFULLY!`);
    console.log(`📊 Total test time: ${processingTime}ms`);
    console.log('═'.repeat(80));
    
  } catch (error) {
    console.error('💥 Comprehensive test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the comprehensive test
runComprehensiveTest().catch(console.error);