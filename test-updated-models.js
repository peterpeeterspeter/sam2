/**
 * Test Updated Replicate Model Versions
 */

import fetch from 'node-fetch';

const REPLICATE_TOKEN = 'r8_7SMbcKeQeFKhh4jEHPhtu0ctSo8aXuF4IK8Ye';

async function testUpdatedModels() {
  console.log('🔐 Testing Updated Replicate Model Versions\n');
  
  try {
    // Test 1: Authentication check
    console.log('1. Testing authentication...');
    
    const accountResponse = await fetch('https://api.replicate.com/v1/account', {
      headers: {
        'Authorization': `Token ${REPLICATE_TOKEN}`,
      }
    });
    
    console.log(`   Status: ${accountResponse.status}`);
    
    if (accountResponse.ok) {
      const accountData = await accountResponse.json();
      console.log(`   ✅ Authentication successful`);
      console.log(`   Account: ${accountData.username || 'N/A'}`);
    } else {
      const errorText = await accountResponse.text();
      console.error(`   ❌ Authentication failed: ${errorText}`);
      return;
    }
    
    // Test 2: Grounding DINO with correct version
    console.log('\n2. Testing Grounding DINO (adirik/grounding-dino)...');
    
    const groundingDinoResponse = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${REPLICATE_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: 'efd10a8ddc57ea28773327e881ce95e20cc1d734c589f7dd01d2036921ed78aa',
        input: {
          image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQIHWNgAAIAAAUAAY27m/MAAAAASUVORK5CYII=',
          query: 'test object',
          box_threshold: 0.5,
          text_threshold: 0.5,
          show_visualisation: false
        }
      })
    });
    
    console.log(`   Status: ${groundingDinoResponse.status}`);
    
    if (groundingDinoResponse.ok) {
      const predictionData = await groundingDinoResponse.json();
      console.log(`   ✅ Grounding DINO prediction created successfully`);
      console.log(`   ID: ${predictionData.id}`);
      console.log(`   Status: ${predictionData.status}`);
    } else {
      const errorText = await groundingDinoResponse.text();
      console.error(`   ❌ Grounding DINO failed: ${errorText}`);
    }
    
    // Test 3: SAM-2 with correct version
    console.log('\n3. Testing SAM-2 (meta/sam-2)...');
    
    const sam2Response = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${REPLICATE_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: 'fe97b453a6455861e3bac769b441ca1f1086110da7466dbb65cf1eecfd60dc83',
        input: {
          image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQIHWNgAAIAAAUAAY27m/MAAAAASUVORK5CYII=',
          use_m2m: true,
          points_per_side: 32,
          pred_iou_thresh: 0.88,
          stability_score_thresh: 0.95
        }
      })
    });
    
    console.log(`   Status: ${sam2Response.status}`);
    
    if (sam2Response.ok) {
      const predictionData = await sam2Response.json();
      console.log(`   ✅ SAM-2 prediction created successfully`);
      console.log(`   ID: ${predictionData.id}`);
      console.log(`   Status: ${predictionData.status}`);
    } else {
      const errorText = await sam2Response.text();
      console.error(`   ❌ SAM-2 failed: ${errorText}`);
    }
    
  } catch (error) {
    console.error('❌ Model test failed:', error.message);
  }
}

testUpdatedModels();