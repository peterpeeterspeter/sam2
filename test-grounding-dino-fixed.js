/**
 * Test the fixed Grounding DINO implementation
 * Verify the coordinate normalization fix works
 */

const fs = require('fs');

// Import the fixed ReplicateService
// We'll load the .env and import the service correctly
require('dotenv').config();

async function testFixedGroundingDino() {
  console.log('🔧 TESTING FIXED GROUNDING DINO');
  console.log('═══════════════════════════════════════════════');
  
  try {
    // Dynamic import for ES modules
    const replicateModule = await import('./lib/services/replicate.ts');
    const { createReplicateService } = replicateModule;
    
    console.log('\n📋 ENVIRONMENT CHECK:');
    console.log('GROUNDED_SAM_API_KEY:', process.env.GROUNDED_SAM_API_KEY ? 'SET' : 'MISSING');
    
    // Create service
    const replicateService = createReplicateService();
    console.log('✅ ReplicateService created');
    
    // Test image
    const hemdImagePath = '/Users/Peter/ghost claude code/Input/resized/hemd-small.jpg';
    const imageBuffer = fs.readFileSync(hemdImagePath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    console.log('✅ Test image loaded');
    
    // Test person detection with fixed coordinates
    console.log('\n👤 TESTING FIXED PERSON DETECTION:');
    const startTime = Date.now();
    
    const detectionResult = await replicateService.detectPersonRegions(base64Image);
    
    const processingTime = Date.now() - startTime;
    console.log(`✅ Detection completed in ${processingTime}ms`);
    
    console.log('\n📊 DETECTION RESULTS:');
    console.log(`Total detections: ${detectionResult.detections.length}`);
    console.log(`Total image area: ${detectionResult.totalImageArea}`);
    console.log(`Processing time: ${detectionResult.processingTime}ms`);
    
    if (detectionResult.detections.length > 0) {
      console.log('\n🎯 DETAILED DETECTION ANALYSIS:');
      detectionResult.detections.forEach((detection, i) => {
        console.log(`  Detection ${i + 1}: ${detection.label}`);
        console.log(`    Confidence: ${(detection.confidence * 100).toFixed(1)}%`);
        console.log(`    Normalized box: [${detection.box.map(n => n.toFixed(3)).join(', ')}]`);
        console.log(`    Area percentage: ${(detection.area * 100).toFixed(2)}%`);
        
        // Verify coordinates are now normalized
        const maxCoord = Math.max(...detection.box);
        const isNormalized = maxCoord <= 1.0;
        console.log(`    Coordinates: ${isNormalized ? '✅ NORMALIZED' : '❌ STILL PIXEL-BASED'}`);
        
        // Check if area is reasonable (should be between 0.1% and 90% for person detection)
        const areaPercent = detection.area * 100;
        const isReasonableArea = areaPercent >= 0.1 && areaPercent <= 90;
        console.log(`    Area validity: ${isReasonableArea ? '✅ REASONABLE' : '❌ UNREASONABLE'}`);
      });
    }
    
    // Test advanced segmentation integration
    console.log('\n🎭 TESTING ADVANCED SEGMENTATION INTEGRATION:');
    
    const segmentationResult = await replicateService.generateSegmentationMasks(base64Image);
    
    console.log('📊 Segmentation results:');
    console.log(`  Combined mask: ${segmentationResult.combinedMask ? 'GENERATED' : 'MISSING'}`);
    console.log(`  Individual masks: ${segmentationResult.individualMasks.length}`);
    console.log(`  Processing time: ${segmentationResult.processingTime}ms`);
    
    // Overall test result
    console.log('\n🎉 OVERALL TEST RESULTS:');
    const allDetectionsNormalized = detectionResult.detections.every(d => Math.max(...d.box) <= 1.0);
    const allAreasReasonable = detectionResult.detections.every(d => d.area >= 0.001 && d.area <= 0.9);
    
    console.log(`✅ Coordinates normalized: ${allDetectionsNormalized}`);
    console.log(`✅ Areas reasonable: ${allAreasReasonable}`);
    console.log(`✅ Segmentation working: ${segmentationResult.individualMasks.length > 0}`);
    
    if (allDetectionsNormalized && allAreasReasonable) {
      console.log('\n🎉 GROUNDING DINO FIX SUCCESSFUL!');
    } else {
      console.log('\n⚠️  Some issues remain');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.stack) console.error('Stack:', error.stack);
  }
}

// Run the test
testFixedGroundingDino().catch(console.error);