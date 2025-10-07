#!/usr/bin/env node

/**
 * Test Gemini API with the corrected API key and model
 */

console.log('🧪 Testing Gemini API with corrected configuration...\n');

async function testGeminiFixed() {
  // Load the GEMINI_API_KEY from .env
  const fs = require('fs');
  const envContent = fs.readFileSync('.env', 'utf8');
  const geminiMatch = envContent.match(/GEMINI_API_KEY="([^"]+)"/);
  const geminiKey = geminiMatch[1];
  
  console.log(`🔑 Using GEMINI_API_KEY: ${geminiKey.substring(0, 10)}...${geminiKey.slice(-6)}`);
  console.log(`🤖 Model: gemini-2.5-flash-lite-preview-09-2025`);
  
  // Load test image
  const path = require('path');
  const imagePath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
  const imageBuffer = fs.readFileSync(imagePath);
  const imageBase64 = imageBuffer.toString('base64');
  
  console.log(`📸 Image: ${imageBase64.length} chars base64\n`);
  
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite-preview-09-2025:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiKey
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              text: "Analyze this garment briefly and return a simple JSON structure with garment_category, closure_type, and neckline_style."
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
          maxOutputTokens: 500
        }
      })
    });
    
    console.log(`📡 Response: ${response.status} ${response.statusText}`);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.log('❌ Error response:');
      console.log(errorText);
      return false;
    }
    
    const result = await response.json();
    console.log('✅ Success! Response structure:');
    console.log(`   - Candidates: ${result.candidates?.length || 0}`);
    
    const analysisText = result.candidates?.[0]?.content?.parts?.[0]?.text;
    if (analysisText) {
      console.log(`   - Analysis length: ${analysisText.length} chars`);
      console.log('\n📄 Analysis result:');
      console.log(analysisText);
      
      // Try to parse JSON
      try {
        const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          console.log('\n📊 Parsed JSON:');
          console.log(JSON.stringify(parsed, null, 2));
        }
      } catch (parseError) {
        console.log('⚠️ Could not parse as JSON, but response received');
      }
    }
    
    return true;
    
  } catch (error) {
    console.error('💥 Request failed:', error.message);
    return false;
  }
}

testGeminiFixed().then(success => {
  if (success) {
    console.log('\n🎉 Gemini API is now working correctly!');
    console.log('💡 Ready to test the full pipeline with corrected API key');
  } else {
    console.log('\n❌ Gemini API still has issues');
  }
}).catch(console.error);