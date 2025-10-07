#!/usr/bin/env node

/**
 * Test both Google API keys from .env file
 */

console.log('🔑 Testing Google API keys from .env file...\n');

async function testAPIKey(keyName, keyValue) {
  console.log(`🧪 Testing ${keyName}: ${keyValue.substring(0, 10)}...${keyValue.slice(-6)}`);
  
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${keyValue}`);
    console.log(`   Status: ${response.status} ${response.statusText}`);
    
    if (response.ok) {
      const data = await response.json();
      console.log(`   ✅ VALID - Found ${data.models?.length || 0} models`);
      
      // Check for Gemini 2.5 Flash models
      const flashModels = data.models?.filter(m => 
        m.name.includes('gemini-2.5-flash') ||
        m.name.includes('gemini-1.5-flash')
      ) || [];
      
      console.log(`   📋 Flash models available: ${flashModels.length}`);
      flashModels.slice(0, 3).forEach(model => {
        console.log(`      - ${model.name}`);
      });
      
      return true;
    } else {
      const errorText = await response.text();
      console.log(`   ❌ INVALID - ${errorText.substring(0, 100)}...`);
      return false;
    }
  } catch (error) {
    console.log(`   💥 ERROR - ${error.message}`);
    return false;
  }
}

async function main() {
  // Load .env file manually
  const fs = require('fs');
  const envContent = fs.readFileSync('.env', 'utf8');
  
  const geminiMatch = envContent.match(/GEMINI_API_KEY="([^"]+)"/);
  const googleMatch = envContent.match(/GOOGLE_API_KEY="([^"]+)"/);
  
  const geminiKey = geminiMatch ? geminiMatch[1] : null;
  const googleKey = googleMatch ? googleMatch[1] : null;
  
  console.log(`Found GEMINI_API_KEY: ${geminiKey ? 'YES' : 'NO'}`);
  console.log(`Found GOOGLE_API_KEY: ${googleKey ? 'YES' : 'NO'}\n`);
  
  const results = [];
  
  if (geminiKey) {
    const result = await testAPIKey('GEMINI_API_KEY', geminiKey);
    results.push({ key: 'GEMINI_API_KEY', value: geminiKey, valid: result });
  }
  
  if (googleKey) {
    const result = await testAPIKey('GOOGLE_API_KEY', googleKey);
    results.push({ key: 'GOOGLE_API_KEY', value: googleKey, valid: result });
  }
  
  console.log('\n📊 Summary:');
  results.forEach(r => {
    console.log(`   ${r.key}: ${r.valid ? '✅ VALID' : '❌ INVALID'}`);
  });
  
  const validKey = results.find(r => r.valid);
  if (validKey) {
    console.log(`\n🎯 Recommended: Use ${validKey.key} in analysis.ts`);
    console.log(`   Current process.env.GOOGLE_API_KEY: ${process.env.GOOGLE_API_KEY?.substring(0, 10)}...`);
    
    if (validKey.value !== process.env.GOOGLE_API_KEY) {
      console.log('   ⚠️ Environment variable differs from .env file');
      console.log(`   💡 Update analysis.ts to use process.env.${validKey.key}`);
    }
  } else {
    console.log('\n❌ No valid API keys found - need to refresh keys');
  }
}

main().catch(console.error);