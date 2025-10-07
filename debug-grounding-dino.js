/**
 * Debug Grounding DINO Function
 * Test and analyze the Grounding DINO implementation
 */

const fs = require('fs');
const path = require('path');

// Import the ReplicateService
const { createReplicateService } = require('./lib/services/replicate.ts');

async function debugGroundingDino() {
  console.log('🔍 DEBUG: Grounding DINO Function Analysis');
  console.log('═══════════════════════════════════════════════════');
  
  try {
    // 1. Check environment variables
    console.log('\n📋 ENVIRONMENT CHECK:');
    console.log('GROUNDED_SAM_API_KEY:', process.env.GROUNDED_SAM_API_KEY ? 'SET' : 'MISSING');
    console.log('REPLICATE_API_TOKEN:', process.env.REPLICATE_API_TOKEN ? 'SET' : 'MISSING');
    
    // 2. Test service initialization
    console.log('\n🔧 SERVICE INITIALIZATION:');
    let replicateService;
    try {
      replicateService = createReplicateService();
      console.log('✅ ReplicateService created successfully');
    } catch (error) {
      console.error('❌ ReplicateService creation failed:', error.message);
      return;
    }

    // 3. Test with HEMD image
    const hemdImagePath = '/Users/Peter/ghost claude code/Input/resized/hemd-shirt.jpg';
    console.log('\n📸 TESTING WITH HEMD IMAGE:');
    console.log('Image path:', hemdImagePath);
    
    if (!fs.existsSync(hemdImagePath)) {
      console.error('❌ HEMD image not found at:', hemdImagePath);
      return;
    }
    
    // Convert to base64 for API
    const imageBuffer = fs.readFileSync(hemdImagePath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    console.log('📦 Image converted to base64, size:', Math.round(base64Image.length / 1024), 'KB');

    // 4. Test person detection
    console.log('\n👤 TESTING PERSON DETECTION:');
    try {
      const startTime = Date.now();
      const personDetection = await replicateService.detectPersonRegions(base64Image);
      const processingTime = Date.now() - startTime;
      
      console.log('✅ Person detection completed in', processingTime, 'ms');
      console.log('📊 Detection results:');
      console.log('  Total detections:', personDetection.detections.length);
      console.log('  Total image area:', personDetection.totalImageArea);
      console.log('  Processing time:', personDetection.processingTime, 'ms');
      
      if (personDetection.detections.length > 0) {
        console.log('\n🎯 DETECTION DETAILS:');
        personDetection.detections.forEach((detection, i) => {
          console.log(`  Detection ${i + 1}:`);
          console.log(`    Label: ${detection.label}`);
          console.log(`    Confidence: ${(detection.confidence * 100).toFixed(1)}%`);
          console.log(`    Box: [${detection.box.map(n => n.toFixed(3)).join(', ')}]`);
          console.log(`    Area: ${(detection.area * 100).toFixed(2)}%`);
        });
      } else {
        console.log('⚠️  No person regions detected');
      }
      
    } catch (error) {
      console.error('❌ Person detection failed:', error.message);
      console.error('   Error type:', error.constructor.name);
      if (error.code) console.error('   Error code:', error.code);
    }

    // 5. Test specific Grounding DINO queries
    console.log('\n🎯 TESTING SPECIFIC GROUNDING DINO QUERIES:');
    
    const testQueries = [
      'person wearing shirt',
      'human face',
      'hands and arms',
      'clothing garment',
      'shirt collar',
      'fabric material'
    ];
    
    for (const query of testQueries) {
      try {
        console.log(`\n🔍 Testing query: "${query}"`);
        const startTime = Date.now();
        
        const result = await replicateService.runGroundingDino({
          image: base64Image,
          query: query,
          box_threshold: 0.25,
          text_threshold: 0.25,
          show_visualisation: false
        });
        
        const processingTime = Date.now() - startTime;
        console.log(`✅ Query completed in ${processingTime}ms`);
        console.log(`   Detections: ${result.detections?.length || 0}`);
        
        if (result.detections && result.detections.length > 0) {
          const topDetection = result.detections[0];
          console.log(`   Top detection: ${topDetection.label} (${(topDetection.confidence * 100).toFixed(1)}%)`);
        }
        
      } catch (error) {
        console.error(`❌ Query "${query}" failed:`, error.message);
      }
    }

    // 6. Test SAM v2 segmentation
    console.log('\n🎭 TESTING SAM V2 SEGMENTATION:');
    try {
      const startTime = Date.now();
      const segmentationResult = await replicateService.generateSegmentationMasks(base64Image);
      const processingTime = Date.now() - startTime;
      
      console.log('✅ SAM v2 segmentation completed in', processingTime, 'ms');
      console.log('📊 Segmentation results:');
      console.log('  Combined mask:', segmentationResult.combinedMask ? 'GENERATED' : 'MISSING');
      console.log('  Individual masks:', segmentationResult.individualMasks.length);
      console.log('  Processing time:', segmentationResult.processingTime, 'ms');
      
    } catch (error) {
      console.error('❌ SAM v2 segmentation failed:', error.message);
      console.error('   Error type:', error.constructor.name);
      if (error.code) console.error('   Error code:', error.code);
    }

    // 7. Integration test: Full Grounded-SAM pipeline
    console.log('\n🔗 TESTING FULL GROUNDED-SAM PIPELINE:');
    try {
      const startTime = Date.now();
      
      // Step 1: Detect person regions
      const personDetection = await replicateService.detectPersonRegions(base64Image);
      console.log('✅ Step 1: Person detection completed');
      
      // Step 2: Generate masks
      const maskResult = await replicateService.generateSegmentationMasks(base64Image);
      console.log('✅ Step 2: Mask generation completed');
      
      const totalTime = Date.now() - startTime;
      console.log(`🎉 Full pipeline completed in ${totalTime}ms`);
      
      // Analysis
      console.log('\n📈 PIPELINE ANALYSIS:');
      console.log(`  Person regions: ${personDetection.detections.length}`);
      console.log(`  Generated masks: ${maskResult.individualMasks.length}`);
      console.log(`  Success rate: ${maskResult.individualMasks.length > 0 ? '100%' : '0%'}`);
      
    } catch (error) {
      console.error('❌ Full pipeline failed:', error.message);
    }

  } catch (error) {
    console.error('❌ Debug session failed:', error);
  }
}

// Run the debug analysis
debugGroundingDino().catch(console.error);