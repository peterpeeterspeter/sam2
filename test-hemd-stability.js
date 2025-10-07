#!/usr/bin/env node

/**
 * Test HEMD Image Processing with Stabilized Pipeline
 * Tests the industrial-grade stability fixes implemented
 */

const fs = require('fs').promises;
const path = require('path');

async function testHemdProcessing() {
  console.log('🧪 Testing HEMD Image with Stabilized Ghost Mannequin Pipeline');
  console.log('================================================================');
  
  const hemdImagePath = path.join(__dirname, 'Input', 'hemd.jpg');
  
  try {
    // Check if image exists
    await fs.access(hemdImagePath);
    console.log(`✅ Found HEMD image: ${hemdImagePath}`);
    
    // Convert image to base64
    const imageBuffer = await fs.readFile(hemdImagePath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    console.log(`📊 Image size: ${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`);
    
    // Prepare request payload (using HEMD image as both on-model and flat-lay for testing)
    const payload = {
      aOnModelUrl: base64Image,
      bFlatlayUrl: base64Image, // Using same image for both (testing purposes)
      config: {
        skipPersonScrub: false,
        enableArtifactPersistence: false,
        qualityGateOverride: false,
        enableMemoryOptimization: true,
        useStaticMaskCache: true,
        enableStabilityPatterns: true,
        memoryThreshold: 400, // MB
        enableGarbageCollection: true
      }
    };
    
    console.log('🚀 Sending request to stabilized pipeline...');
    console.log('Memory optimization: ✅ Enabled');
    console.log('Static mask caching: ✅ Enabled');  
    console.log('Stability patterns: ✅ Enabled');
    console.log('GC management: ✅ Enabled');
    
    const startTime = Date.now();
    
    // Make request to the API
    const response = await fetch('http://localhost:3001/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload)
    });
    
    const processingTime = Date.now() - startTime;
    console.log(`⏱️  Processing time: ${processingTime}ms`);
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }
    
    const result = await response.json();
    
    console.log('\n📊 Pipeline Result Summary:');
    console.log('==========================');
    
    if (result.success) {
      console.log('✅ Pipeline Status: SUCCESS');
      console.log(`🎯 Processing Time: ${result.processing_time || processingTime}ms`);
      console.log(`🏷️  Garment Category: ${result.analysis?.garment_category || 'Unknown'}`);
      console.log(`👔 Closure Type: ${result.analysis?.closure_type || 'Unknown'}`);
      console.log(`🔍 Polygons Generated: ${result.polygons?.length || 0}`);
      
      // Memory and stability metrics
      if (result.stabilityMetrics) {
        console.log('\n🛡️  Stability Metrics:');
        console.log(`Memory Usage: ${result.stabilityMetrics.memoryUsage || 'N/A'}MB`);
        console.log(`Success Rate: ${result.stabilityMetrics.successRate || 'N/A'}%`);
        console.log(`Circuit Breaker: ${result.stabilityMetrics.circuitBreakerStatus || 'N/A'}`);
      }
      
      // Quality metrics
      if (result.quality_score) {
        console.log(`⭐ Quality Score: ${(result.quality_score * 100).toFixed(1)}%`);
      }
      
      // Cache performance
      if (result.cacheMetrics) {
        console.log('\n💾 Cache Performance:');
        console.log(`Cache Hits: ${result.cacheMetrics.hits || 0}`);
        console.log(`Cache Misses: ${result.cacheMetrics.misses || 0}`);
        console.log(`Cache Size: ${result.cacheMetrics.sizeMB || 0}MB`);
      }
      
      // Error resilience
      if (result.errorHandling) {
        console.log('\n🚨 Error Handling:');
        console.log(`Recovered Errors: ${result.errorHandling.recoveredErrors || 0}`);
        console.log(`Fallback Usage: ${result.errorHandling.fallbacksUsed || 0}`);
      }
      
      console.log('\n✅ Test completed successfully!');
      
    } else {
      console.log('❌ Pipeline Status: FAILED');
      console.log(`Error: ${result.error || 'Unknown error'}`);
      
      if (result.errorDetails) {
        console.log('\nError Details:');
        console.log(`Stage: ${result.errorDetails.stage || 'Unknown'}`);
        console.log(`Type: ${result.errorDetails.type || 'Unknown'}`);
        console.log(`Memory at failure: ${result.errorDetails.memoryUsage || 'Unknown'}MB`);
      }
    }
    
    // Test memory cleanup
    console.log('\n🧹 Testing Memory Cleanup:');
    if (global.gc) {
      const beforeGC = process.memoryUsage();
      global.gc();
      const afterGC = process.memoryUsage();
      
      console.log(`Memory before GC: ${(beforeGC.heapUsed / 1024 / 1024).toFixed(1)}MB`);
      console.log(`Memory after GC: ${(afterGC.heapUsed / 1024 / 1024).toFixed(1)}MB`);
      console.log(`Memory freed: ${((beforeGC.heapUsed - afterGC.heapUsed) / 1024 / 1024).toFixed(1)}MB`);
    } else {
      console.log('⚠️  Garbage collection not available');
    }
    
  } catch (error) {
    console.error('\n❌ Test failed:');
    console.error(`Error: ${error.message}`);
    
    if (error.code === 'ENOENT') {
      console.error('💡 Make sure the HEMD image exists at Input/hemd.jpg');
    } else if (error.code === 'ECONNREFUSED') {
      console.error('💡 Make sure the development server is running on port 3001');
      console.error('   Run: NODE_OPTIONS="--expose-gc" npm run dev');
    }
    
    process.exit(1);
  }
}

// Run the test
if (require.main === module) {
  testHemdProcessing().catch(console.error);
}