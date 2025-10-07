#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

async function testPipelineStages() {
  console.log('🔍 Testing Ghost Mannequin Pipeline Stages');
  console.log('==========================================');
  
  // Read input image
  const inputPath = './Input/hemd.jpg';
  const imageBuffer = fs.readFileSync(inputPath);
  const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
  
  console.log(`✅ Input image loaded: ${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`);
  
  try {
    const response = await fetch('http://localhost:3001/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        aOnModelUrl: base64Image,
        bFlatlayUrl: base64Image,
        config: {
          skipPersonScrub: false,
          enableFlashGeneration: true,
          debugMode: true
        }
      })
    });

    if (!response.ok) {
      console.error(`❌ API Error: ${response.status} ${response.statusText}`);
      const errorText = await response.text();
      console.error('Error details:', errorText);
      return;
    }

    const result = await response.json();
    
    console.log('\n📊 PIPELINE RESULTS:');
    console.log('====================');
    console.log(`Success: ${result.success}`);
    console.log(`Quality Score: ${result.qualityScore}%`);
    console.log(`Processing Time: ${result.processingTimeMs}ms`);
    console.log(`Final Health: ${result.health}`);
    
    if (result.ghostMannequinUrl) {
      console.log('\n🖼️ GENERATED IMAGE:');
      console.log(`Type: ${result.ghostMannequinUrl.startsWith('data:') ? 'Base64 Data URL' : 'URL'}`);
      console.log(`Size: ${(result.ghostMannequinUrl.length / 1024).toFixed(1)}KB`);
      
      // Save the generated image
      if (result.ghostMannequinUrl.startsWith('data:image/')) {
        const base64Data = result.ghostMannequinUrl.split(',')[1];
        const outputPath = `./output-pipeline-test-${Date.now()}.png`;
        fs.writeFileSync(outputPath, base64Data, 'base64');
        console.log(`✅ Saved generated image: ${outputPath}`);
      }
    }

    if (result.stageOutputs) {
      console.log('\n📋 STAGE OUTPUTS:');
      console.log('=================');
      Object.entries(result.stageOutputs).forEach(([stage, output]) => {
        console.log(`${stage}: ${JSON.stringify(output, null, 2)}`);
      });
    }

    if (result.qualityMetrics) {
      console.log('\n🎯 QUALITY METRICS:');
      console.log('===================');
      console.log(JSON.stringify(result.qualityMetrics, null, 2));
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testPipelineStages();