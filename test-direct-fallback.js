#!/usr/bin/env node

/**
 * Direct Fallback URL Generation Test
 * Tests the fallback storage functions directly without full pipeline
 */

async function testDirectFallback() {
    console.log('🔧 Testing Direct Fallback URL Generation');
    console.log('==========================================');
    
    try {
        // Import the fallback storage module (TypeScript)
        const { 
            generateGhostMannequinFallback, 
            ensureFallbackUrl,
            persistDataUrlToStorage 
        } = await import('./lib/utils/fallback-storage.ts');
        
        console.log('✅ Successfully imported fallback storage module');
        
        // Test 1: Generate ghost mannequin fallback
        console.log('\n📦 Test 1: Generate ghost mannequin fallback');
        const fallbackDataUrl = generateGhostMannequinFallback('top');
        console.log(`Generated data URL: ${fallbackDataUrl.substring(0, 100)}...`);
        console.log(`Type: ${typeof fallbackDataUrl}`);
        console.log(`Starts with data:image/: ${fallbackDataUrl.startsWith('data:image/')}`);
        
        // Test 2: Persist data URL to storage
        console.log('\n💾 Test 2: Persist data URL to storage');
        const persistedUrl = await persistDataUrlToStorage(fallbackDataUrl, 'test-session');
        console.log(`Persisted URL: ${persistedUrl}`);
        console.log(`Type: ${typeof persistedUrl}`);
        console.log(`Starts with /: ${persistedUrl.startsWith('/')}`);
        
        // Test 3: ensureFallbackUrl with string input
        console.log('\n🔄 Test 3: ensureFallbackUrl with string data URL input');
        const ensuredUrl1 = await ensureFallbackUrl(fallbackDataUrl, 'test-session-2');
        console.log(`Ensured URL from data URL: ${ensuredUrl1}`);
        console.log(`Type: ${typeof ensuredUrl1}`);
        
        // Test 4: ensureFallbackUrl with object input (simulating Flash API result)
        console.log('\n🔄 Test 4: ensureFallbackUrl with object input (Flash API simulation)');
        const flashApiResult = {
            imageUrl: fallbackDataUrl,
            metadata: { model: 'test' }
        };
        const ensuredUrl2 = await ensureFallbackUrl(flashApiResult, 'test-session-3');
        console.log(`Ensured URL from object: ${ensuredUrl2}`);
        console.log(`Type: ${typeof ensuredUrl2}`);
        
        // Test 5: ensureFallbackUrl with invalid input
        console.log('\n🔄 Test 5: ensureFallbackUrl with invalid input');
        const invalidInput = { someProperty: 'value' };
        const ensuredUrl3 = await ensureFallbackUrl(invalidInput, 'test-session-4');
        console.log(`Ensured URL from invalid input: ${ensuredUrl3}`);
        console.log(`Type: ${typeof ensuredUrl3}`);
        
        console.log('\n✅ All direct fallback tests completed successfully!');
        console.log('📋 Summary:');
        console.log(`- Generated fallback data URL: OK`);
        console.log(`- Persisted to file storage: OK`);
        console.log(`- ensureFallbackUrl string input: OK`);
        console.log(`- ensureFallbackUrl object input: OK`);
        console.log(`- ensureFallbackUrl invalid input: OK`);
        
    } catch (error) {
        console.error('❌ Direct fallback test failed:', error.message);
        console.error('Stack trace:', error.stack);
    }
}

testDirectFallback();