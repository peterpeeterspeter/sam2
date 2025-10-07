/**
 * Debug Replicate API Failure
 * Test why SAM v2 / Grounding DINO calls are failing and causing fallback
 */

import { createReplicateService } from './lib/services/replicate.js';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🔍 Debugging Replicate API Failure\n');

async function debugReplicateFailure() {
  try {
    // Test environment variables
    console.log('📋 Environment Check:');
    console.log(`   GROUNDED_SAM_API_KEY: ${process.env.GROUNDED_SAM_API_KEY ? '✅ Set' : '❌ Missing'}`);
    console.log(`   Token length: ${process.env.GROUNDED_SAM_API_KEY?.length || 0} chars\n`);
    
    // Create Replicate service
    console.log('🔧 Creating Replicate service...');
    const replicateService = createReplicateService(process.env.GROUNDED_SAM_API_KEY);
    console.log('✅ Service created\n');
    
    // Load test image
    const testImagePath = join(__dirname, 'Input', 'resized', 'hemd-small.jpg');
    console.log(`📸 Loading test image: ${testImagePath}`);
    
    if (!fs.existsSync(testImagePath)) {
      throw new Error(`Test image not found: ${testImagePath}`);
    }
    
    const imageBuffer = fs.readFileSync(testImagePath);
    const imageBase64 = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    console.log(`✅ Image loaded: ${(imageBuffer.length / 1024).toFixed(1)}KB\n`);
    
    // Test Grounding DINO
    console.log('🎯 Testing Grounding DINO...');
    const startTime = Date.now();
    
    try {
      const detectionResult = await replicateService.runGroundingDino({
        image: imageBase64,
        query: 'garment, clothing, shirt, top',
        box_threshold: 0.25,
        text_threshold: 0.25,
        show_visualisation: false
      });
      
      const dinoDuration = Date.now() - startTime;
      console.log(`✅ Grounding DINO Success in ${dinoDuration}ms`);
      console.log(`   Detections: ${detectionResult.detections?.length || 0}`);
      
      if (detectionResult.detections?.length > 0) {
        detectionResult.detections.forEach((det, i) => {
          console.log(`   Detection ${i + 1}: ${det.label} (${(det.confidence * 100).toFixed(1)}%)`);
        });
      }
      
    } catch (dinoError) {
      console.error('❌ Grounding DINO Failed:');
      console.error(`   Error: ${dinoError.message}`);
      console.error(`   Duration: ${Date.now() - startTime}ms`);
      
      if (dinoError.message.includes('401')) {
        console.error('   → Authentication error: Check GROUNDED_SAM_API_KEY');
      } else if (dinoError.message.includes('404')) {
        console.error('   → Model not found: Check model version hash');
      } else if (dinoError.message.includes('413')) {
        console.error('   → Request too large: Image may be too big');
      }
      
      throw dinoError;
    }
    
    console.log('\n🔬 Testing SAM v2...');
    const sam2StartTime = Date.now();
    
    try {
      const segmentationResult = await replicateService.runSAM2({
        image: imageBase64,
        use_m2m: true,
        points_per_side: 32,
        pred_iou_thresh: 0.88,
        stability_score_thresh: 0.95
      });
      
      const sam2Duration = Date.now() - sam2StartTime;
      console.log(`✅ SAM v2 Success in ${sam2Duration}ms`);
      console.log(`   Individual masks: ${segmentationResult.individual_masks?.length || 0}`);
      console.log(`   Combined mask: ${segmentationResult.combined_mask ? 'Generated' : 'Missing'}`);
      
    } catch (sam2Error) {
      console.error('❌ SAM v2 Failed:');
      console.error(`   Error: ${sam2Error.message}`);
      console.error(`   Duration: ${Date.now() - sam2StartTime}ms`);
      
      throw sam2Error;
    }
    
    console.log('\n🎉 All Replicate APIs working correctly!');
    console.log('   → The pipeline should be using real AI processing');
    console.log('   → Issue may be in error handling or fallback logic');
    
  } catch (error) {
    console.error('\n💥 Replicate API Debug Failed:');
    console.error(`   Root Error: ${error.message}`);
    
    if (error.code) {
      console.error(`   Error Code: ${error.code}`);
    }
    
    console.error('\n🔧 Possible Solutions:');
    console.error('   1. Check API token is valid and has credits');
    console.error('   2. Verify model version hashes are current');
    console.error('   3. Reduce image size if too large');
    console.error('   4. Check network connectivity to replicate.com');
    
    process.exit(1);
  }
}

debugReplicateFailure();