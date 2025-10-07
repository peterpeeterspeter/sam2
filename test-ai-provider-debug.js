#!/usr/bin/env node

/**
 * Test AI Provider System debugging
 */

console.log('🔧 TESTING AI PROVIDER SYSTEM DEBUG...\n');

async function testAIProviderSystem() {
  try {
    // Load environment variables from .env manually
    require('dotenv').config();
    
    console.log('📋 Environment variables check:');
    console.log(`   GEMINI_API_KEY: ${process.env.GEMINI_API_KEY ? 'SET' : 'NOT SET'}`);
    console.log(`   GOOGLE_API_KEY: ${process.env.GOOGLE_API_KEY ? 'SET' : 'NOT SET'}`);
    console.log(`   ANTHROPIC_API_KEY: ${process.env.ANTHROPIC_API_KEY ? 'SET' : 'NOT SET'}`);
    console.log(`   OPENROUTER_API_KEY: ${process.env.OPENROUTER_API_KEY ? 'SET' : 'NOT SET'}\n`);
    
    // Dynamically import the AI provider manager
    const { aiProviderManager } = await import('./lib/config/ai-providers.ts');
    
    console.log('🔍 AI Provider System status:');
    const providerStatus = aiProviderManager.getProviderStatus();
    
    console.log(`   Total providers: ${providerStatus.length}`);
    
    providerStatus.forEach(status => {
      console.log(`   - ${status.name} (${status.provider.type}): ${status.available ? '✅ Available' : '❌ Unavailable'}`);
      console.log(`     Priority: ${status.provider.priority}, Model: ${status.provider.model}`);
      if (status.lastError) {
        console.log(`     Last error: ${status.lastError}`);
      }
    });
    
    console.log('\n🧪 Testing provider selection for image analysis:');
    const bestProvider = await aiProviderManager.getBestProvider({
      feature: 'imageAnalysis',
      priority: 'quality'
    });
    
    if (bestProvider) {
      console.log(`✅ Best provider selected: ${bestProvider.name} (${bestProvider.type})`);
      console.log(`   Model: ${bestProvider.model}`);
      console.log(`   Base URL: ${bestProvider.baseUrl || 'Default'}`);
    } else {
      console.log('❌ No providers available for image analysis');
    }
    
    console.log('\n🎯 Testing executeWithAIFallback functionality:');
    const { executeWithAIFallback } = await import('./lib/config/ai-providers.ts');
    
    try {
      const result = await executeWithAIFallback(
        'imageAnalysis',
        async (provider) => {
          console.log(`   🔄 Testing provider: ${provider.name}`);
          
          // Simple test - just return provider info
          return {
            providerName: provider.name,
            providerType: provider.type,
            model: provider.model,
            success: true
          };
        },
        'quality'
      );
      
      console.log('✅ executeWithAIFallback test successful:');
      console.log(`   Provider used: ${result.providerName}`);
      console.log(`   Type: ${result.providerType}`);
      console.log(`   Model: ${result.model}`);
      
    } catch (fallbackError) {
      console.log('❌ executeWithAIFallback test failed:', fallbackError.message);
    }
    
    console.log('\n🎉 AI Provider System debugging complete!');
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the test
testAIProviderSystem().catch(console.error);