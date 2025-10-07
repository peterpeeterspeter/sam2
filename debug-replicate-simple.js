/**
 * Simple Replicate API Test
 */

import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🔍 Testing Replicate API Direct\n');

async function testReplicate() {
  try {
    console.log('📋 Environment Check:');
    console.log(`   GROUNDED_SAM_API_KEY: ${process.env.GROUNDED_SAM_API_KEY ? '✅ Set' : '❌ Missing'}`);
    
    if (!process.env.GROUNDED_SAM_API_KEY) {
      throw new Error('Missing GROUNDED_SAM_API_KEY environment variable');
    }
    
    // Load small test image
    const testImagePath = join(__dirname, 'Input', 'resized', 'hemd-small.jpg');
    const imageBuffer = fs.readFileSync(testImagePath);
    const imageBase64 = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    
    console.log(`📸 Test image: ${(imageBuffer.length / 1024).toFixed(1)}KB\n`);
    
    // Test Grounding DINO directly
    console.log('🎯 Testing Grounding DINO API...');
    
    const response = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${process.env.GROUNDED_SAM_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: 'idea-research/grounding-dino:4932ba5c072c68b72ae03e36c67d2ede5c9c92a9e59eeb3f5e6daaa71c55f3e2',
        input: {
          image: imageBase64,
          query: 'garment, clothing, shirt',
          box_threshold: 0.25,
          text_threshold: 0.25,
          show_visualisation: false
        }
      })
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ Replicate API Error: ${response.status} ${response.statusText}`);
      console.error(`   Response: ${errorText}`);
      throw new Error(`Replicate API failed: ${response.status}`);
    }
    
    const prediction = await response.json();
    console.log(`✅ Prediction created: ${prediction.id}`);
    console.log(`   Status: ${prediction.status}`);
    console.log(`   Model: ${prediction.version}`);
    
    // The prediction would need polling to complete, but this shows the API is accessible
    console.log('\n🎉 Replicate API is accessible and working!');
    console.log('   → Authentication successful');
    console.log('   → Model version is valid');
    console.log('   → Image upload successful');
    console.log('\n🔧 The issue is likely in the pipeline error handling or service import');
    
  } catch (error) {
    console.error('\n💥 Replicate API Test Failed:');
    console.error(`   Error: ${error.message}`);
    
    if (error.message.includes('401')) {
      console.error('   → Check GROUNDED_SAM_API_KEY is valid');
    } else if (error.message.includes('404')) {
      console.error('   → Check model version hash is correct');
    } else if (error.message.includes('413')) {
      console.error('   → Image may be too large');
    }
  }
}

testReplicate();