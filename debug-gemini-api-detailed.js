#!/usr/bin/env node

/**
 * Debug Gemini API 400 errors - detailed analysis of request structure
 */

console.log('🔧 Debugging Gemini 2.5 Flash-Lite Preview API request structure...\n');

// Test the exact request structure from analysis.ts
async function testGeminiAPIRequest() {
  try {
    // Read the HEMD image for testing
    const fs = require('fs');
    const path = require('path');
    
    const imagePath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    const imageBuffer = fs.readFileSync(imagePath);
    const imageBase64 = imageBuffer.toString('base64');
    
    console.log(`📸 Image loaded: ${imageBase64.length} characters base64`);
    
    // Test the exact API request structure from analysis.ts
    const requestBody = {
      contents: [{
        parts: [
          {
            text: `Analyze this garment image and return structured JSON with: garment_category, closure_type, neckline_style, sleeve_configuration, labels_found, preserve_details, hollow_regions. 
            
            For hollow_regions, identify areas that should remain hollow for ghost mannequin effect:
            - neckline: neck opening areas that should stay hollow
            - sleeves: sleeve openings that should remain hollow  
            - armholes: armhole openings for sleeveless garments
            - front_opening: button/zip closures that create openings
            - other: any other hollow areas
            
            Each hollow_region should specify:
            - region_type: type of hollow area
            - keep_hollow: true if area should remain hollow
            - inner_visible: true if interior should be visible through opening
            - inner_description: description of what's visible inside
            - edge_sampling_notes: notes for edge processing
            
            Focus on identifying key structural elements and any labels/branding that must be preserved.`
          },
          {
            inline_data: {
              mime_type: "image/jpeg",
              data: imageBase64
            }
          }
        ]
      }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 1000
      }
    };
    
    console.log('📋 Request structure:');
    console.log('- Contents array with 1 item');
    console.log('- Parts array with 2 items (text + image)');
    console.log('- Generation config with temp 0.1, max tokens 1000');
    console.log('- Image mime type: image/jpeg');
    console.log(`- Base64 length: ${imageBase64.length}\n`);
    
    // Test the API call
    console.log('🚀 Making API request to Gemini 2.5 Flash-Lite Preview...');
    
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite-preview-09-2025:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GOOGLE_API_KEY
      },
      body: JSON.stringify(requestBody)
    });
    
    console.log(`📡 Response status: ${response.status} ${response.statusText}`);
    console.log('📋 Response headers:');
    for (const [key, value] of response.headers.entries()) {
      console.log(`   ${key}: ${value}`);
    }
    
    const responseText = await response.text();
    console.log(`\n📄 Response body (${responseText.length} chars):`);
    console.log(responseText.substring(0, 1000));
    
    if (!response.ok) {
      console.log('\n❌ API call failed - analyzing error details...');
      
      try {
        const errorData = JSON.parse(responseText);
        console.log('🔍 Parsed error details:');
        console.log(JSON.stringify(errorData, null, 2));
      } catch (parseError) {
        console.log('⚠️ Could not parse error response as JSON');
      }
      
      // Test different request variations
      console.log('\n🧪 Testing alternative request structures...');
      
      // Test 1: Without generation config
      console.log('\n🧪 Test 1: Without generation config...');
      const simpleRequest = {
        contents: [{
          parts: [
            {
              text: "Analyze this garment image briefly."
            },
            {
              inline_data: {
                mime_type: "image/jpeg",
                data: imageBase64.substring(0, 10000) // Smaller image
              }
            }
          ]
        }]
      };
      
      const simpleResponse = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite-preview-09-2025:generateContent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': process.env.GOOGLE_API_KEY
        },
        body: JSON.stringify(simpleRequest)
      });
      
      console.log(`📡 Simple request status: ${simpleResponse.status}`);
      
      // Test 2: Check model availability
      console.log('\n🧪 Test 2: Check available models...');
      const modelsResponse = await fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + process.env.GOOGLE_API_KEY);
      console.log(`📡 Models list status: ${modelsResponse.status}`);
      
      if (modelsResponse.ok) {
        const modelsData = await modelsResponse.json();
        console.log('📋 Available models:');
        modelsData.models?.slice(0, 5).forEach(model => {
          console.log(`   - ${model.name}`);
        });
        
        // Check if our target model exists
        const targetModel = modelsData.models?.find(m => 
          m.name.includes('gemini-2.5-flash') || 
          m.name.includes('lite-preview')
        );
        
        if (targetModel) {
          console.log(`✅ Found matching model: ${targetModel.name}`);
        } else {
          console.log('❌ Target model not found in available models');
        }
      }
      
    } else {
      console.log('\n✅ API call succeeded!');
      
      try {
        const result = JSON.parse(responseText);
        console.log('📋 Response structure:');
        console.log(`   - Candidates: ${result.candidates?.length || 0}`);
        console.log(`   - Content parts: ${result.candidates?.[0]?.content?.parts?.length || 0}`);
        
        const analysisText = result.candidates?.[0]?.content?.parts?.[0]?.text;
        if (analysisText) {
          console.log(`   - Analysis text length: ${analysisText.length}`);
          console.log('📄 Analysis preview:');
          console.log(analysisText.substring(0, 300) + '...');
        }
      } catch (parseError) {
        console.log('⚠️ Could not parse successful response');
      }
    }
    
  } catch (error) {
    console.error('💥 Test failed with error:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the test
testGeminiAPIRequest().catch(console.error);