#!/usr/bin/env node

/**
 * Check exact model names available for Gemini 2.5 Flash
 */

console.log('🔍 Checking available Gemini model names...\n');

async function checkModels() {
  const fs = require('fs');
  const envContent = fs.readFileSync('.env', 'utf8');
  const geminiMatch = envContent.match(/GEMINI_API_KEY="([^"]+)"/);
  const geminiKey = geminiMatch[1];
  
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${geminiKey}`);
  const data = await response.json();
  
  console.log('📋 All available Gemini models:');
  const geminiModels = data.models.filter(m => m.name.includes('gemini'));
  
  geminiModels.forEach(model => {
    console.log(`   - ${model.name}`);
    if (model.description) {
      console.log(`     ${model.description.substring(0, 80)}...`);
    }
  });
  
  console.log('\n🎯 Recommended model for analysis:');
  
  // Find the best model for our use case
  const flash25Models = geminiModels.filter(m => m.name.includes('gemini-2.5-flash'));
  
  if (flash25Models.length > 0) {
    const preferredModel = flash25Models.find(m => m.name.includes('lite')) || flash25Models[0];
    console.log(`   ${preferredModel.name}`);
    
    // Extract just the model identifier
    const modelId = preferredModel.name.replace('models/', '');
    console.log(`\n💡 Update analysis.ts endpoint to:`);
    console.log(`   https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent`);
  } else {
    console.log('   No Gemini 2.5 Flash models found');
  }
}

checkModels().catch(console.error);