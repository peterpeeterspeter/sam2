#!/usr/bin/env node

/**
 * Test Flash API using the same header approach as the pipeline
 */

require('dotenv').config();

// Use built-in fetch for Node 18+ or fallback to node-fetch
const fetch = globalThis.fetch || require('node-fetch');

async function testFlashAPIWithHeader() {
  console.log('🧪 Testing Flash API with x-goog-api-key header (same as pipeline)...');
  
  const apiKey = process.env.GEMINI_API_KEY;
  console.log(`API Key (first 10 chars): ${apiKey?.substring(0, 10)}...`);
  
  if (!apiKey) {
    console.error('❌ No API key found in environment');
    return;
  }

  try {
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent';
    
    const payload = {
      contents: [{
        parts: [{
          text: "Generate a simple test image of a white t-shirt on a transparent background."
        }]
      }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 8192,
        responseModalities: ["TEXT", "IMAGE"]
      }
    };

    console.log('Making Flash API call with header...');
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(payload)
    });

    console.log(`Response status: ${response.status}`);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ API Error (${response.status}):`, errorText);
      return;
    }

    const result = await response.json();
    console.log('✅ API Response received successfully');
    
    if (result.candidates && result.candidates[0]) {
      const parts = result.candidates[0].content.parts;
      
      let hasText = false;
      let hasImage = false;
      
      for (const part of parts) {
        if (part.text) {
          console.log(`✅ Text Response: "${part.text}"`);
          hasText = true;
        }
        
        const imageData = part.inlineData || part.inline_data;
        if (imageData?.data) {
          const mimeType = imageData.mimeType || imageData.mime_type || 'image/png';
          console.log(`✅ Image Generated: ${mimeType}, ${imageData.data.length} base64 chars`);
          hasImage = true;
        }
      }
      
      if (hasImage) {
        console.log('🎉 Flash Image 2.5 with header authentication is working correctly!');
      } else if (hasText) {
        console.log('🎉 Flash Image 2.5 API key works with header but no image generated.');
      } else {
        console.log('⚠️ API working but unexpected response format');
      }
    } else {
      console.log('⚠️ Unexpected response format:', JSON.stringify(result, null, 2));
    }

  } catch (error) {
    console.error('❌ Flash API test failed:', error.message);
    console.error('   Stack:', error.stack);
  }
}

testFlashAPIWithHeader();