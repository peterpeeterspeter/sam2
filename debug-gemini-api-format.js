#!/usr/bin/env node

/**
 * Debug Gemini API format against official documentation
 */

console.log('🔧 DEBUGGING GEMINI API FORMAT AGAINST DOCUMENTATION...\n');

async function debugGeminiFormat() {
  try {
    // Load environment variables
    require('dotenv').config();
    
    console.log('📋 Current Configuration Analysis:');
    console.log(`   API Key: ${process.env.GEMINI_API_KEY ? 'SET' : 'NOT SET'}`);
    
    // Load test image
    const fs = require('fs');
    const path = require('path');
    
    const imagePath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    const imageBuffer = fs.readFileSync(imagePath);
    const imageBase64 = imageBuffer.toString('base64');
    
    console.log(`📸 Test image: ${Math.round(imageBuffer.length / 1024)} KB`);
    console.log(`   Base64 length: ${imageBase64.length} chars`);
    console.log(`   Image size: ${imageBuffer.length} bytes (limit: 20MB = ${20 * 1024 * 1024} bytes)`);
    
    // Test different model endpoints based on documentation
    const modelsToTest = [
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite-preview-09-2025',
      'gemini-2.5-pro',
      'gemini-1.5-flash'
    ];
    
    for (const model of modelsToTest) {
      console.log(`\n🧪 Testing model: ${model}`);
      
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      console.log(`   Endpoint: ${endpoint}`);
      
      // Create request body according to documentation
      const requestBody = {
        contents: [{
          parts: [
            {
              text: "Describe this garment briefly."
            },
            {
              inline_data: {
                mime_type: "image/jpeg",  // Documentation format
                data: imageBase64.substring(0, 50000) // Use smaller sample for testing
              }
            }
          ]
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 100
        }
      };
      
      console.log(`   Request size: ${JSON.stringify(requestBody).length} chars`);
      
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': process.env.GEMINI_API_KEY
          },
          body: JSON.stringify(requestBody)
        });
        
        console.log(`   📡 Status: ${response.status} ${response.statusText}`);
        
        if (response.ok) {
          const result = await response.json();
          console.log(`   ✅ SUCCESS! Model ${model} works`);
          console.log(`   Response structure: ${Object.keys(result).join(', ')}`);
          
          if (result.candidates && result.candidates[0]) {
            const text = result.candidates[0].content?.parts?.[0]?.text;
            console.log(`   Sample response: ${text?.substring(0, 100)}...`);
          }
          
          // Found working model, no need to test others
          break;
          
        } else {
          const errorText = await response.text();
          console.log(`   ❌ FAILED: ${errorText.substring(0, 200)}...`);
        }
        
      } catch (error) {
        console.log(`   💥 ERROR: ${error.message}`);
      }
    }
    
    console.log('\n📋 DOCUMENTATION COMPLIANCE CHECK:');
    console.log('   ✅ Endpoint format: https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent');
    console.log('   ✅ Headers: x-goog-api-key (not Authorization)');
    console.log('   ✅ Request structure: contents[].parts[].inline_data.mime_type');
    console.log('   ❓ Model naming: Need to verify which models are available');
    
    console.log('\n🎉 Gemini API format debugging complete!');
    
  } catch (error) {
    console.error('💥 Debug failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the debug
debugGeminiFormat().catch(console.error);