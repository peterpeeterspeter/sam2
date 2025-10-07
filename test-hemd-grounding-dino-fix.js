/**
 * Test HEMD image with fixed Grounding DINO
 * Run through the actual API endpoint to test the fix
 */

const fs = require('fs');

async function testHemdGroundingDinoFix() {
  console.log('🔧 TESTING HEMD WITH FIXED GROUNDING DINO');
  console.log('═══════════════════════════════════════════════');
  
  try {
    // Load test image
    const hemdImagePath = '/Users/Peter/ghost claude code/Input/resized/hemd-small.jpg';
    const imageBuffer = fs.readFileSync(hemdImagePath);
    const base64Image = imageBuffer.toString('base64');
    
    console.log('✅ HEMD image loaded, size:', Math.round(base64Image.length / 1024), 'KB');
    
    // Test through the actual API endpoint
    console.log('\n📡 TESTING THROUGH GHOST API ENDPOINT:');
    
    const requestBody = {
      flatlay: `data:image/jpeg;base64,${base64Image}`,
      options: {
        preserveLabels: true,
        outputSize: '1024x1024',
        backgroundColor: 'white'
      }
    };
    
    console.log('📤 Sending request to API...');
    const startTime = Date.now();
    
    const response = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ API request failed:', response.status, errorText);
      return;
    }
    
    const result = await response.json();
    const processingTime = Date.now() - startTime;
    
    console.log(`✅ API request completed in ${processingTime}ms`);
    console.log('📊 Response status:', result.status);
    
    // Analyze the response for Grounding DINO improvements
    if (result.status === 'completed') {
      console.log('\n🎉 PIPELINE COMPLETED SUCCESSFULLY!');
      
      // Check if we have mask artifacts that would use Grounding DINO
      if (result.masks) {
        console.log('\n🎭 MASK ARTIFACTS ANALYSIS:');
        console.log('  Polygons generated:', result.masks.polygons?.length || 0);
        console.log('  Refined silhouette:', result.masks.refined_silhouette_url ? 'YES' : 'NO');
        
        if (result.masks.metrics) {
          console.log('\n📐 QUALITY METRICS:');
          console.log('  Symmetry:', (result.masks.metrics.symmetry * 100).toFixed(1) + '%');
          console.log('  Edge roughness:', result.masks.metrics.edge_roughness_px?.toFixed(2) + 'px');
          console.log('  Shoulder width ratio:', result.masks.metrics.shoulder_width_ratio?.toFixed(3));
          console.log('  Neck inner ratio:', result.masks.metrics.neck_inner_ratio?.toFixed(3));
          
          // Check if metrics are reasonable (indicating Grounding DINO fix worked)
          const hasReasonableMetrics = result.masks.metrics.symmetry >= 0.1 && 
                                     result.masks.metrics.symmetry <= 1.0 &&
                                     result.masks.metrics.edge_roughness_px < 100;
          
          console.log('\n🔍 GROUNDING DINO FIX VERIFICATION:');
          console.log('  Reasonable metrics:', hasReasonableMetrics ? '✅ YES' : '❌ NO');
          
          if (hasReasonableMetrics) {
            console.log('  🎉 Grounding DINO coordinate fix appears to be working!');
          } else {
            console.log('  ⚠️  Metrics still seem unreasonable, fix may not be complete');
          }
        }
        
        // Check polygons structure
        if (result.masks.polygons && result.masks.polygons.length > 0) {
          console.log('\n📐 POLYGON ANALYSIS:');
          result.masks.polygons.forEach((polygon, i) => {
            console.log(`  Polygon ${i + 1}: ${polygon.name}`);
            console.log(`    Points: ${polygon.pts?.length || 0}`);
            
            if (polygon.pts && polygon.pts.length > 0) {
              // Check if polygon coordinates are normalized
              const allPoints = polygon.pts.flat();
              const maxCoord = Math.max(...allPoints);
              const isNormalized = maxCoord <= 1.0;
              console.log(`    Coordinates: ${isNormalized ? '✅ NORMALIZED' : '❌ PIXEL-BASED'}`);
              
              if (polygon.pts.length > 2) {
                const firstPoint = polygon.pts[0];
                const lastPoint = polygon.pts[polygon.pts.length - 1];
                console.log(`    First point: [${firstPoint[0].toFixed(3)}, ${firstPoint[1].toFixed(3)}]`);
                console.log(`    Last point: [${lastPoint[0].toFixed(3)}, ${lastPoint[1].toFixed(3)}]`);
              }
            }
          });
        }
      }
      
      // Check processing times
      if (result.metrics?.stageTimings) {
        console.log('\n⏱️  STAGE TIMINGS:');
        Object.entries(result.metrics.stageTimings).forEach(([stage, time]) => {
          console.log(`  ${stage}: ${time}ms`);
        });
      }
      
    } else if (result.status === 'failed') {
      console.log('\n❌ PIPELINE FAILED:');
      console.log('  Error:', result.error?.message || 'Unknown error');
      console.log('  Stage:', result.error?.stage || 'Unknown stage');
      console.log('  Code:', result.error?.code || 'Unknown code');
      
    } else if (result.status === 'processing') {
      console.log('\n⏳ PIPELINE STILL PROCESSING');
      
    } else {
      console.log('\n📊 PIPELINE STATUS:', result.status);
    }
    
    // Log the full result for analysis
    console.log('\n📋 FULL RESPONSE (first 1000 chars):');
    const resultStr = JSON.stringify(result, null, 2);
    console.log(resultStr.substring(0, 1000) + (resultStr.length > 1000 ? '...' : ''));
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.error('💡 Make sure the Next.js dev server is running: npm run dev');
    }
  }
}

// Run the test
testHemdGroundingDinoFix().catch(console.error);