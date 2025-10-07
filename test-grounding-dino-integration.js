/**
 * Test Grounding DINO Integration Issues
 * Verify the actual bugs in the service integration
 */

const fs = require('fs');
const path = require('path');

async function testGroundingDinoIntegration() {
  console.log('🔧 GROUNDING DINO INTEGRATION TEST');
  console.log('═══════════════════════════════════════════════════');
  
  // Test the ReplicateService implementation
  const apiKey = "r8_7SMbcKeQeFKhh4jEHPhtu0ctSo8aXuF4IK8Ye";
  
  try {
    // 1. Test image data
    const hemdImagePath = '/Users/Peter/ghost claude code/Input/resized/hemd-small.jpg';
    const imageBuffer = fs.readFileSync(hemdImagePath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    
    console.log('\n🧪 TESTING ACTUAL REPLICATE SERVICE LOGIC:');
    
    // Simulate what ReplicateService.detectPersonRegions does
    console.log('\n📡 Making API call...');
    const startTime = Date.now();
    
    const createResponse = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: 'adirik/grounding-dino:efd10a8ddc57ea28773327e881ce95e20cc1d734c589f7dd01d2036921ed78aa',
        input: {
          image: base64Image,
          query: 'person, human, body, skin, face, hands, arms, legs, torso, chest, back, shoulders, neck, visible flesh',
          box_threshold: 0.3,
          text_threshold: 0.3,
          show_visualisation: false
        }
      })
    });

    const prediction = await createResponse.json();
    
    // Poll for result
    let attempts = 0;
    let result = null;
    while (attempts < 60) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      attempts++;
      
      const pollResponse = await fetch(`https://api.replicate.com/v1/predictions/${prediction.id}`, {
        headers: { 'Authorization': `Token ${apiKey}` }
      });

      const currentResult = await pollResponse.json();
      if (currentResult.status === 'succeeded') {
        result = currentResult.output;
        break;
      } else if (currentResult.status === 'failed') {
        throw new Error(`Prediction failed: ${currentResult.error}`);
      }
    }
    
    const processingTime = Date.now() - startTime;
    console.log(`✅ API call completed in ${processingTime}ms`);
    
    // 2. Test the ReplicateService processing logic
    console.log('\n🔍 ANALYZING REPLICATE SERVICE PROCESSING:');
    
    if (!result || !result.detections) {
      console.error('❌ No result or detections from API');
      return;
    }
    
    console.log(`📊 Raw detections: ${result.detections.length}`);
    console.log('📋 First detection:', JSON.stringify(result.detections[0], null, 2));
    
    // Simulate the enrichedDetections processing from ReplicateService.detectPersonRegions
    const enrichedDetections = result.detections.map(detection => {
      if (!detection) {
        console.warn('[Test] Null detection:', detection);
        return null;
      }
      
      // Handle both 'box' and 'bbox' formats from different model versions
      const boxCoords = detection.box || detection.bbox;
      
      if (!boxCoords || !Array.isArray(boxCoords)) {
        console.warn('[Test] Invalid detection format:', detection);
        return null;
      }
      
      console.log(`🔍 Processing detection: ${detection.label}`);
      console.log(`   Raw bbox: [${boxCoords.join(', ')}]`);
      
      const [x1, y1, x2, y2] = boxCoords;
      const width = x2 - x1;
      const height = y2 - y1;
      const area = width * height;
      
      console.log(`   Width: ${width}, Height: ${height}`);
      console.log(`   Area: ${area}`);
      
      // Check if coordinates are normalized or pixel-based
      const maxCoord = Math.max(...boxCoords);
      const isNormalized = maxCoord <= 1.0;
      const isPixelBased = maxCoord > 1.0;
      
      console.log(`   Max coordinate: ${maxCoord}`);
      console.log(`   Coordinate type: ${isNormalized ? 'NORMALIZED (0-1)' : 'PIXEL-BASED'}`);
      
      if (isPixelBased) {
        console.log('   ⚠️  BUG: ReplicateService assumes normalized but got pixel coordinates!');
      }
      
      return {
        box: boxCoords, // Normalize to 'box' format
        confidence: detection.confidence,
        label: detection.label,
        area,
        coordinateType: isNormalized ? 'normalized' : 'pixel',
        isValid: true
      };
    }).filter(Boolean);
    
    // Test the area calculation bug
    console.log('\n📐 TESTING AREA CALCULATION:');
    const totalImageArea = 1.0; // ReplicateService assumes normalized coordinates
    
    enrichedDetections.forEach((detection, i) => {
      const areaPercentage = detection.area; // Current buggy calculation
      const actualImageArea = 1024 * 1024; // Assume 1024x1024 pixel image 
      const correctedAreaPercentage = detection.coordinateType === 'pixel' 
        ? detection.area / actualImageArea 
        : detection.area;
      
      console.log(`Detection ${i + 1} (${detection.label}):`);
      console.log(`  Current area calc: ${(areaPercentage * 100).toFixed(2)}% (WRONG)`);
      console.log(`  Corrected area calc: ${(correctedAreaPercentage * 100).toFixed(2)}%`);
      console.log(`  Error magnitude: ${(areaPercentage / correctedAreaPercentage).toFixed(0)}x too large`);
    });
    
    // 3. Test Advanced Segmentation integration
    console.log('\n🎭 TESTING ADVANCED SEGMENTATION INTEGRATION:');
    
    // Simulate AdvancedSegmentation.executeMultiComponentSegmentation call
    const segmentationPrompts = [
      'shirt garment boundary, complete outline, precise edges',
      'crew neckline opening, neck cavity, collar area',
      'short sleeve openings, armhole edges, cuff boundaries',
      'garment hem boundary, bottom edge, hemline'
    ];
    
    console.log('🎯 Segmentation prompts to test:');
    segmentationPrompts.forEach((prompt, i) => {
      console.log(`  ${i + 1}. "${prompt}"`);
    });
    
    // Test one segmentation prompt
    console.log('\n🔍 Testing segmentation prompt...');
    const segTestResponse = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: 'adirik/grounding-dino:efd10a8ddc57ea28773327e881ce95e20cc1d734c589f7dd01d2036921ed78aa',
        input: {
          image: base64Image,
          query: segmentationPrompts[0],
          box_threshold: 0.15,
          text_threshold: 0.15,
          show_visualisation: false
        }
      })
    });

    const segPrediction = await segTestResponse.json();
    
    // Quick poll
    let segAttempts = 0;
    while (segAttempts < 30) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      segAttempts++;
      
      const segPollResponse = await fetch(`https://api.replicate.com/v1/predictions/${segPrediction.id}`, {
        headers: { 'Authorization': `Token ${apiKey}` }
      });

      const segResult = await segPollResponse.json();
      if (segResult.status === 'succeeded') {
        console.log(`✅ Segmentation test: ${segResult.output.detections?.length || 0} detections`);
        if (segResult.output.detections?.length > 0) {
          console.log(`   Top result: ${segResult.output.detections[0].label} (${(segResult.output.detections[0].confidence * 100).toFixed(1)}%)`);
        }
        break;
      } else if (segResult.status === 'failed') {
        console.log('❌ Segmentation test failed:', segResult.error);
        break;
      }
    }
    
    // 4. Summary of issues found
    console.log('\n📋 GROUNDING DINO ISSUES IDENTIFIED:');
    
    const issues = [];
    const hasPixelCoords = enrichedDetections.some(d => d.coordinateType === 'pixel');
    
    if (hasPixelCoords) {
      issues.push('🐛 COORDINATE SYSTEM BUG: API returns pixel coordinates but service expects normalized (0-1)');
    }
    
    if (result.detections?.some(d => !d.box && d.bbox)) {
      issues.push('✅ PROPERTY NAME: Service correctly handles bbox/box format difference');
    }
    
    console.log(`\n📊 ISSUE COUNT: ${issues.length}`);
    issues.forEach((issue, i) => {
      console.log(`  ${i + 1}. ${issue}`);
    });
    
    if (issues.length === 0) {
      console.log('✅ No critical issues found in Grounding DINO integration');
    } else {
      console.log('⚠️  Issues require fixes in ReplicateService');
    }
    
  } catch (error) {
    console.error('❌ Integration test failed:', error.message);
  }
}

// Run the test
testGroundingDinoIntegration().catch(console.error);