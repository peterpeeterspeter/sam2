/**
 * Test Replicate Service Import
 */

async function testReplicateImport() {
  try {
    console.log('🧪 Testing Replicate service import...\n');
    
    // Test the same import as used in the pipeline
    console.log('1. Testing dynamic import...');
    const { createReplicateService } = await import('./lib/services/replicate.js');
    console.log('✅ Dynamic import successful');
    
    console.log('2. Testing service creation...');
    const testToken = 'test_token';
    
    try {
      const service = createReplicateService(testToken);
      console.log('✅ Service creation successful');
      console.log('   Service instance:', typeof service);
    } catch (createError) {
      console.error('❌ Service creation failed:', createError.message);
    }
    
    console.log('\n3. Testing with environment variable...');
    console.log(`   GROUNDED_SAM_API_KEY: ${process.env.GROUNDED_SAM_API_KEY ? 'Present' : 'Missing'}`);
    
    if (process.env.GROUNDED_SAM_API_KEY) {
      try {
        const service = createReplicateService();
        console.log('✅ Service creation with env var successful');
      } catch (envError) {
        console.error('❌ Service creation with env var failed:', envError.message);
      }
    }
    
  } catch (importError) {
    console.error('❌ Import failed:', importError.message);
    console.error('   Error type:', importError.name);
    console.error('   Stack:', importError.stack?.split('\n').slice(0, 3));
    
    // This is likely the root cause of the pipeline fallback
    console.log('\n💡 Root Cause Found:');
    console.log('   The pipeline is failing at the import stage');
    console.log('   This explains why it falls back to analytical polygons');
  }
}

// Load environment variables
import('dotenv').then(dotenv => {
  dotenv.config();
  testReplicateImport();
}).catch(err => {
  console.error('Failed to load dotenv:', err);
  testReplicateImport();
});