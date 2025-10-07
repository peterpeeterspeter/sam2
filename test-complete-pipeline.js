/**
 * Test Complete Grounding DINO Pipeline with Temp Image Service
 */

const fs = require('fs');

async function testCompletePipeline() {
  try {
    console.log('🚀 TESTING COMPLETE GROUNDING DINO PIPELINE');
    console.log('═══════════════════════════════════════════\n');
    
    // Step 1: Load test image as base64
    const imagePath = '/Users/Peter/ghost claude code/Input/resized/hemd-small.jpg';
    console.log(`📸 Loading image: ${imagePath}`);
    
    if (!fs.existsSync(imagePath)) {
      throw new Error(`Image not found: ${imagePath}`);
    }
    
    const imageBuffer = fs.readFileSync(imagePath);
    const base64 = imageBuffer.toString('base64');
    const dataUrl = `data:image/jpeg;base64,${base64}`;
    
    console.log(`✅ Image loaded: ${Math.round(imageBuffer.length / 1024)} KB\n`);
    
    // Step 2: Test temp image service
    console.log('🔗 STEP 1: Creating public URL...');
    
    const tempImageResponse = await fetch('http://localhost:3000/api/temp-image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        base64DataUrl: dataUrl
      })
    });
    
    if (!tempImageResponse.ok) {
      throw new Error(`Temp image API failed: ${tempImageResponse.status} ${tempImageResponse.statusText}`);
    }
    
    const tempImageResult = await tempImageResponse.json();
    console.log(`✅ Public URL created: ${tempImageResult.url}\n`);
    
    // Step 3: Test public access
    console.log('🧪 STEP 2: Testing public access...');
    
    const accessResponse = await fetch(tempImageResult.url);
    if (accessResponse.ok) {
      console.log(`✅ Public access confirmed: ${accessResponse.status} ${accessResponse.statusText}`);
      console.log(`📄 Content-Type: ${accessResponse.headers.get('content-type')}`);
      console.log(`📏 Content-Length: ${accessResponse.headers.get('content-length')} bytes\n`);
    } else {
      throw new Error(`Public access failed: ${accessResponse.status} ${accessResponse.statusText}`);
    }
    
    // Step 4: Test Grounding DINO with public URL
    console.log('🎯 STEP 3: Testing Grounding DINO with public URL...');
    
    const replicateToken = process.env.GROUNDED_SAM_API_KEY || 'r8_7SMbcKeQeFKhh4jEHPhtu0ctSo8aXuF4IK8Ye';
    
    const groundingDinoResponse = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${replicateToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: 'adirik/grounding-dino:efd10a8ddc57ea28773327e881ce95e20cc1d734c589f7dd01d2036921ed78aa',
        input: {
          image: tempImageResult.url, // Using our public URL!
          query: 'person, human, body, skin, face, hands, arms, legs',
          box_threshold: 0.3,
          text_threshold: 0.3,
          show_visualisation: false
        }
      })
    });
    
    if (!groundingDinoResponse.ok) {
      throw new Error(`Grounding DINO failed: ${groundingDinoResponse.status} ${groundingDinoResponse.statusText}`);
    }
    
    const prediction = await groundingDinoResponse.json();
    console.log(`✅ Grounding DINO prediction created: ${prediction.id}`);
    
    // Step 5: Poll for completion
    console.log('⏳ STEP 4: Waiting for Grounding DINO to complete...');
    
    let result = null;
    const startTime = Date.now();
    const timeout = 300000; // 5 minutes
    
    while (Date.now() - startTime < timeout) {
      const pollResponse = await fetch(`https://api.replicate.com/v1/predictions/${prediction.id}`, {
        headers: { 'Authorization': `Token ${replicateToken}` }
      });
      
      if (!pollResponse.ok) {
        throw new Error(`Poll failed: ${pollResponse.status}`);
      }
      
      const pollResult = await pollResponse.json();
      console.log(`   Status: ${pollResult.status}`);
      
      if (pollResult.status === 'succeeded') {
        result = pollResult.output;
        break;
      }
      
      if (pollResult.status === 'failed') {
        throw new Error(`Grounding DINO failed: ${pollResult.error}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    if (!result) {
      throw new Error('Grounding DINO timed out');
    }
    
    // Step 6: Analyze results
    console.log('\n🎉 SUCCESS! Complete pipeline working!');
    console.log('═══════════════════════════════════════');
    console.log(`✅ Base64 → Public URL: Working`);
    console.log(`✅ Public URL Access: Working`);
    console.log(`✅ Grounding DINO: Working`);
    console.log(`✅ Detections Found: ${result.detections?.length || 0}`);
    
    if (result.detections && result.detections.length > 0) {
      console.log('\n🔍 Detection Details:');
      result.detections.forEach((detection, index) => {
        console.log(`   ${index + 1}. Label: "${detection.label}"`);
        console.log(`      Confidence: ${detection.confidence.toFixed(3)}`);
        console.log(`      Box: [${detection.box.map(n => n.toFixed(2)).join(', ')}]`);
      });
    }
    
    console.log('\n🚀 READY TO INTEGRATE WITH ENHANCED PIPELINE!');
    
    return result;
    
  } catch (error) {
    console.error('\n❌ PIPELINE TEST FAILED:');
    console.error(error.message);
    throw error;
  }
}

// Run test
testCompletePipeline()
  .then(() => {
    console.log('\n✅ Complete pipeline test passed!');
  })
  .catch(error => {
    console.error('\n💥 Pipeline test failed:', error.message);
    process.exit(1);
  });