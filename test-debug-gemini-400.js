/**
 * Debug Gemini 400 Error - Quick API Test
 */

async function debugGemini400Error() {
  console.log('🔍 DEBUGGING GEMINI 400 ERROR');
  console.log('═══════════════════════════════');
  
  try {
    const geminiApiKey = process.env.GEMINI_API_KEY || "AIzaSyDa4kSnJxm-O73bzn1_TKLz35rUp8n1Jgw";
    console.log('🔑 API Key:', geminiApiKey ? 'Available' : 'Missing');
    console.log('🔑 Key length:', geminiApiKey?.length || 0);
    
    // Simple test request
    console.log('\n📤 Testing simple Gemini API call...');
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: "Say hello"
          }]
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 100
        }
      })
    });
    
    console.log('📊 Response status:', response.status);
    console.log('📊 Response headers:', Object.fromEntries(response.headers.entries()));
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Gemini API Error:');
      console.error('Status:', response.status, response.statusText);
      console.error('Body:', errorText);
      
      // Try to parse error
      try {
        const errorJson = JSON.parse(errorText);
        console.error('Error JSON:', JSON.stringify(errorJson, null, 2));
      } catch (e) {
        console.error('Error not JSON, raw text:', errorText);
      }
      
      return;
    }
    
    const result = await response.json();
    console.log('✅ Gemini API working:', result.candidates?.[0]?.content?.parts?.[0]?.text);
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Full error:', error);
  }
}

debugGemini400Error().catch(console.error);