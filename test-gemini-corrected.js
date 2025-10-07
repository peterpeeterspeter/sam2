#!/usr/bin/env node

/**
 * Test Gemini API with corrected configuration
 */

console.log('🧪 TESTING GEMINI WITH CORRECTED CONFIGURATION...\n');

async function testCorrectedGemini() {
  try {
    // Load environment variables
    require('dotenv').config();
    
    // Load test image
    const fs = require('fs');
    const path = require('path');
    
    const imagePath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    const imageBuffer = fs.readFileSync(imagePath);
    const imageBase64 = imageBuffer.toString('base64');
    
    console.log(`📸 Test image: ${Math.round(imageBuffer.length / 1024)} KB`);
    
    // Test the exact configuration from our provider
    console.log('\n🧪 Testing AI Provider configuration:');
    const providerConfig = {
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
      model: 'gemini-2.5-flash',
      apiKey: process.env.GEMINI_API_KEY
    };
    
    console.log(`   Model: ${providerConfig.model}`);
    console.log(`   Endpoint: ${providerConfig.baseUrl}/${providerConfig.model}:generateContent`);
    
    const requestBody = {
      contents: [{
        parts: [
          {
            text: `Analyze this garment image and return structured JSON with: garment_category, closure_type, neckline_style, sleeve_configuration, labels_found, preserve_details, hollow_regions.`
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
    
    const startTime = Date.now();
    
    const response = await fetch(`${providerConfig.baseUrl}/${providerConfig.model}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': providerConfig.apiKey
      },
      body: JSON.stringify(requestBody)
    });
    
    const processingTime = Date.now() - startTime;
    
    console.log(`📡 Response: ${response.status} ${response.statusText} (${processingTime}ms)`);
    
    if (response.ok) {
      const result = await response.json();
      console.log('✅ SUCCESS! Gemini API working with corrected configuration');
      
      console.log('\n📊 Response structure:');
      console.log(`   Candidates: ${result.candidates?.length || 0}`);
      console.log(`   Model version: ${result.modelVersion || 'unknown'}`);
      console.log(`   Response ID: ${result.responseId || 'unknown'}`);
      
      if (result.usageMetadata) {
        console.log(`   Token usage: ${JSON.stringify(result.usageMetadata)}`);
      }
      
      if (result.candidates && result.candidates[0]) {
        const candidate = result.candidates[0];
        console.log(`   Finish reason: ${candidate.finishReason || 'unknown'}`);
        
        if (candidate.content && candidate.content.parts && candidate.content.parts[0]) {
          const analysisText = candidate.content.parts[0].text;
          console.log(`\n📄 Analysis text (${analysisText.length} chars):`);
          console.log(analysisText.substring(0, 300) + '...');
          
          // Try to parse JSON
          try {
            const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]);
              console.log('\n🎯 Parsed JSON structure:');
              Object.keys(parsed).forEach(key => {
                console.log(`   ${key}: ${JSON.stringify(parsed[key]).substring(0, 50)}...`);
              });
            } else {
              console.log('⚠️ No JSON structure found in response');
            }
          } catch (parseError) {
            console.log('⚠️ Could not parse JSON from response');
          }
        }
      }
      
      // Test with AI Provider Manager
      console.log('\n🔧 Testing with AI Provider Manager:');
      const { aiProviderManager } = await import('./lib/config/ai-providers.ts');
      
      const providers = aiProviderManager.getProviderStatus();
      console.log(`   Available providers: ${providers.length}`);
      
      providers.forEach(provider => {
        console.log(`   - ${provider.name}: ${provider.available ? '✅' : '❌'} (${provider.provider.model})`);
      });
      
    } else {
      const errorText = await response.text();
      console.log('❌ FAILED:');
      console.log(errorText);
    }
    
    console.log('\n🎉 Corrected configuration test completed!');
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the test
testCorrectedGemini().catch(console.error);