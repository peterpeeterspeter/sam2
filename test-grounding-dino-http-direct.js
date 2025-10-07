/**
 * Test Grounding DINO with direct HTTP URL (bypass base64 issue)
 */

class ReplicateService {
  constructor(config) {
    this.config = {
      baseUrl: 'https://api.replicate.com/v1',
      ...config
    };
  }

  async runGroundingDino(input) {
    try {
      console.log(`[Replicate] Running Grounding DINO with query: "${input.query}"`);
      console.log(`[Replicate] Image URL: ${input.image}`);
      
      const response = await fetch(`${this.config.baseUrl}/predictions`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${this.config.apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          version: 'adirik/grounding-dino:efd10a8ddc57ea28773327e881ce95e20cc1d734c589f7dd01d2036921ed78aa',
          input: {
            image: input.image,
            query: input.query,
            box_threshold: input.box_threshold || 0.25,
            text_threshold: input.text_threshold || 0.25,
            show_visualisation: input.show_visualisation || false
          }
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Replicate API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const prediction = await response.json();
      console.log('[Replicate] Prediction created:', prediction.id);
      
      const result = await this.waitForCompletion(prediction.id);
      
      console.log(`[Replicate] ✅ Grounding DINO completed with ${result.detections?.length || 0} detections`);
      
      return result;
      
    } catch (error) {
      console.error('[Replicate] ❌ Grounding DINO failed:', error);
      throw error;
    }
  }

  async waitForCompletion(predictionId, timeoutMs = 300000) {
    const startTime = Date.now();
    const pollInterval = 2000; // 2 seconds
    
    while (Date.now() - startTime < timeoutMs) {
      try {
        const response = await fetch(`${this.config.baseUrl}/predictions/${predictionId}`, {
          headers: {
            'Authorization': `Token ${this.config.apiToken}`,
          }
        });

        if (!response.ok) {
          throw new Error(`Poll error: ${response.status} ${response.statusText}`);
        }

        const prediction = await response.json();
        
        console.log(`[Replicate] Prediction status: ${prediction.status}`);
        
        if (prediction.status === 'succeeded') {
          return prediction.output;
        }
        
        if (prediction.status === 'failed') {
          throw new Error(`Prediction failed: ${prediction.error}`);
        }
        
        if (prediction.status === 'canceled') {
          throw new Error('Prediction was canceled');
        }
        
        await new Promise(resolve => setTimeout(resolve, pollInterval));
        
      } catch (error) {
        if (error.message.includes('Prediction failed')) {
          throw error;
        }
        console.warn('[Replicate] Poll attempt failed, retrying...', error.message);
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      }
    }
    
    throw new Error(`Prediction timed out after ${timeoutMs}ms`);
  }
}

async function testGroundingDinoWithHttpUrl() {
  try {
    console.log('\n=== Testing Grounding DINO with HTTP URL ===\n');
    
    // Use a publicly accessible test image URL
    const testImageUrl = 'https://images.unsplash.com/photo-1581803118522-7b72a50f7e9f?w=400';
    
    console.log(`[Test] Using public image URL: ${testImageUrl}`);
    
    // Test Grounding DINO with HTTP URL
    const replicateToken = process.env.GROUNDED_SAM_API_KEY || 'r8_7SMbcKeQeFKhh4jEHPhtu0ctSo8aXuF4IK8Ye';
    const replicateService = new ReplicateService({ apiToken: replicateToken });
    
    console.log('\n[Test] Testing person detection with HTTP URL...');
    
    const result = await replicateService.runGroundingDino({
      image: testImageUrl, // HTTP URL - should work
      query: 'person, human, body, skin, face, hands, arms, legs',
      box_threshold: 0.3,
      text_threshold: 0.3,
      show_visualisation: false
    });
    
    console.log('\n[Test] ✅ SUCCESS! Grounding DINO with HTTP URL completed');
    console.log(`[Test] Detections found: ${result.detections?.length || 0}`);
    
    if (result.detections && result.detections.length > 0) {
      console.log('\n[Test] Detection details:');
      result.detections.forEach((detection, index) => {
        console.log(`  ${index + 1}. Label: "${detection.label}" | Confidence: ${detection.confidence.toFixed(3)} | Box: [${detection.box.map(n => n.toFixed(2)).join(', ')}]`);
      });
    }
    
    console.log('\n✅ Grounding DINO works with HTTP URLs - the issue is base64 conversion');
    
    return result;
    
  } catch (error) {
    console.error('\n[Test] ❌ FAILED:', error.message);
    throw error;
  }
}

// Run test
testGroundingDinoWithHttpUrl()
  .then(result => {
    console.log('\n🎯 CONCLUSION: Grounding DINO works with HTTP URLs');
    console.log('🔧 SOLUTION NEEDED: Proper base64 → public HTTP URL conversion');
  })
  .catch(error => {
    console.error('\n💥 Test failed:', error);
    process.exit(1);
  });