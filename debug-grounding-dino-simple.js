/**
 * Simple Grounding DINO Debug Script
 * Test the Grounding DINO API directly without complex imports
 */

const fs = require('fs');

async function debugGroundingDino() {
  console.log('🔍 GROUNDING DINO DEBUG ANALYSIS');
  console.log('═══════════════════════════════════════════════════');
  
  try {
    // 1. Environment Check
    console.log('\n📋 ENVIRONMENT CHECK:');
    const apiKey = process.env.GROUNDED_SAM_API_KEY || process.env.REPLICATE_API_TOKEN;
    console.log('GROUNDED_SAM_API_KEY:', process.env.GROUNDED_SAM_API_KEY ? 'SET' : 'MISSING');
    console.log('REPLICATE_API_TOKEN:', process.env.REPLICATE_API_TOKEN ? 'SET' : 'MISSING');
    
    if (!apiKey) {
      console.error('❌ No API key found. Set GROUNDED_SAM_API_KEY or REPLICATE_API_TOKEN');
      return;
    }

    // 2. Test image preparation
    const hemdImagePath = '/Users/Peter/ghost claude code/Input/resized/hemd-small.jpg';
    console.log('\n📸 IMAGE PREPARATION:');
    console.log('Image path:', hemdImagePath);
    
    if (!fs.existsSync(hemdImagePath)) {
      console.error('❌ HEMD image not found at:', hemdImagePath);
      return;
    }
    
    const imageBuffer = fs.readFileSync(hemdImagePath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    console.log('✅ Image loaded, size:', Math.round(base64Image.length / 1024), 'KB');

    // 3. Test direct Grounding DINO API call
    console.log('\n🎯 TESTING GROUNDING DINO API:');
    
    try {
      const startTime = Date.now();
      
      // Create prediction
      console.log('📤 Creating Grounding DINO prediction...');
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
            query: 'person wearing shirt, human face, skin, hands, arms',
            box_threshold: 0.25,
            text_threshold: 0.25,
            show_visualisation: false
          }
        })
      });

      if (!createResponse.ok) {
        const errorText = await createResponse.text();
        console.error('❌ Create prediction failed:', createResponse.status, errorText);
        return;
      }

      const prediction = await createResponse.json();
      console.log('✅ Prediction created, ID:', prediction.id);
      console.log('📊 Initial status:', prediction.status);

      // Poll for completion
      console.log('\n⏳ POLLING FOR COMPLETION:');
      let attempts = 0;
      const maxAttempts = 120; // 2 minutes max
      
      while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
        attempts++;
        
        const pollResponse = await fetch(`https://api.replicate.com/v1/predictions/${prediction.id}`, {
          headers: {
            'Authorization': `Token ${apiKey}`,
          }
        });

        if (!pollResponse.ok) {
          console.warn(`⚠️  Poll attempt ${attempts} failed:`, pollResponse.status);
          continue;
        }

        const result = await pollResponse.json();
        console.log(`📊 Attempt ${attempts}: ${result.status}`);
        
        if (result.status === 'succeeded') {
          const processingTime = Date.now() - startTime;
          console.log(`✅ GROUNDING DINO COMPLETED in ${processingTime}ms`);
          
          // Analysis results
          console.log('\n🎯 DETECTION RESULTS:');
          console.log('Raw output type:', typeof result.output);
          
          if (result.output && result.output.detections) {
            console.log('✅ Detections found:', result.output.detections.length);
            
            result.output.detections.forEach((detection, i) => {
              console.log(`  Detection ${i + 1}:`);
              console.log(`    Full detection:`, JSON.stringify(detection, null, 2));
              console.log(`    Label: ${detection.label || 'N/A'}`);
              console.log(`    Confidence: ${detection.confidence ? (detection.confidence * 100).toFixed(1) + '%' : 'N/A'}`);
              
              if (detection.box && Array.isArray(detection.box)) {
                console.log(`    Box: [${detection.box.map(n => n.toFixed(3)).join(', ')}]`);
                const [x1, y1, x2, y2] = detection.box;
                const area = (x2 - x1) * (y2 - y1);
                console.log(`    Area: ${(area * 100).toFixed(2)}%`);
              } else {
                console.log(`    Box: Missing or invalid format`);
              }
            });
          } else {
            console.log('⚠️  No detections in result');
            console.log('   Full output:', JSON.stringify(result.output, null, 2));
          }
          
          // Test additional queries
          console.log('\n🔍 TESTING SPECIFIC QUERIES:');
          await testSpecificQueries(apiKey, base64Image);
          
          return;
          
        } else if (result.status === 'failed') {
          console.error('❌ Prediction failed:', result.error);
          return;
        } else if (result.status === 'canceled') {
          console.error('❌ Prediction was canceled');
          return;
        }
        
        // Still processing, continue polling
      }
      
      console.error('❌ Polling timeout after', maxAttempts, 'attempts');
      
    } catch (error) {
      console.error('❌ Grounding DINO test failed:', error.message);
      if (error.stack) console.error('Stack:', error.stack);
    }

  } catch (error) {
    console.error('❌ Debug session failed:', error);
  }
}

async function testSpecificQueries(apiKey, base64Image) {
  const testQueries = [
    'clothing garment',
    'shirt fabric',
    'human skin',
    'face head',
    'hands arms'
  ];
  
  for (const query of testQueries) {
    try {
      console.log(`🔍 Testing: "${query}"`);
      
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
            query: query,
            box_threshold: 0.15,
            text_threshold: 0.15,
            show_visualisation: false
          }
        })
      });

      if (!createResponse.ok) {
        console.log(`❌ Query "${query}" failed to create:`, createResponse.status);
        continue;
      }

      const prediction = await createResponse.json();
      
      // Quick poll for this query (max 30 seconds)
      let attempts = 0;
      while (attempts < 30) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        attempts++;
        
        const pollResponse = await fetch(`https://api.replicate.com/v1/predictions/${prediction.id}`, {
          headers: { 'Authorization': `Token ${apiKey}` }
        });

        if (pollResponse.ok) {
          const result = await pollResponse.json();
          
          if (result.status === 'succeeded') {
            const detections = result.output?.detections || [];
            console.log(`✅ "${query}": ${detections.length} detections`);
            if (detections.length > 0) {
              const topDetection = detections[0];
              console.log(`   Top: ${topDetection.label} (${(topDetection.confidence * 100).toFixed(1)}%)`);
            }
            break;
          } else if (result.status === 'failed') {
            console.log(`❌ "${query}" failed:`, result.error);
            break;
          }
        }
      }
      
      if (attempts >= 30) {
        console.log(`⏰ "${query}" timed out`);
      }
      
    } catch (error) {
      console.log(`❌ "${query}" error:`, error.message);
    }
  }
}

// Run the debug
debugGroundingDino().catch(console.error);