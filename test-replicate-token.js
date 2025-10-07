/**
 * Test Replicate API Token Directly
 */

import fetch from 'node-fetch';

const REPLICATE_TOKEN = 'r8_7SMbcKeQeFKhh4jEHPhtu0ctSo8aXuF4IK8Ye';

async function testReplicateToken() {
  console.log('🔐 Testing Replicate API Token Directly\n');
  
  try {
    // Test 1: List models (simple authentication test)
    console.log('1. Testing authentication with account info...');
    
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
    
    // Test 2: Create a simple prediction
    console.log('\n2. Testing prediction creation...');
    
    const predictionResponse = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${REPLICATE_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: 'idea-research/grounding-dino:4932ba5c072c68b72ae03e36c67d2ede5c9c92a9e59eeb3f5e6daaa71c55f3e2',
        input: {
          image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQIHWNgAAIAAAUAAY27m/MAAAAASUVORK5CYII=',
          query: 'test object',
          box_threshold: 0.5,
          text_threshold: 0.5,
          show_visualisation: false
        }
      })
    });
    
    console.log(`   Status: ${predictionResponse.status}`);
    
    if (predictionResponse.ok) {
      const predictionData = await predictionResponse.json();
      console.log(`   ✅ Prediction created successfully`);
      console.log(`   ID: ${predictionData.id}`);
      console.log(`   Status: ${predictionData.status}`);
    } else {
      const errorText = await predictionResponse.text();
      console.error(`   ❌ Prediction failed: ${errorText}`);
    }
    
  } catch (error) {
    console.error('❌ Token test failed:', error.message);
  }
}

testReplicateToken();