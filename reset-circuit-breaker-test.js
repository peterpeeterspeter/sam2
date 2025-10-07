#!/usr/bin/env node

/**
 * Reset Circuit Breaker through Import
 * Tests the manual reset functionality
 */

async function resetAndTest() {
  console.log('🔄 Testing circuit breaker reset...');
  
  try {
    // Import the module directly to reset
    const { globalStabilityManager } = await import('./lib/ghost/pipeline-stability.ts');
    
    console.log('1. Checking current health status...');
    const initialHealth = await globalStabilityManager.healthCheck();
    console.log(`   Current status: ${initialHealth.status}`);
    console.log(`   Circuit breaker: ${initialHealth.metrics.circuitBreakerState}`);
    console.log(`   Total requests: ${initialHealth.metrics.totalRequests}`);
    console.log(`   Failed requests: ${initialHealth.metrics.failedRequests}`);
    
    console.log('\n2. Resetting circuit breaker...');
    globalStabilityManager.resetCircuitBreaker();
    
    console.log('\n3. Checking health status after reset...');
    const finalHealth = await globalStabilityManager.healthCheck();
    console.log(`   New status: ${finalHealth.status}`);
    console.log(`   Circuit breaker: ${finalHealth.metrics.circuitBreakerState}`);
    console.log(`   Total requests: ${finalHealth.metrics.totalRequests}`);
    console.log(`   Failed requests: ${finalHealth.metrics.failedRequests}`);
    
    console.log('\n✅ Circuit breaker reset test completed!');
    
    if (finalHealth.status === 'HEALTHY') {
      console.log('🎉 Pipeline should now accept requests');
    } else {
      console.log('⚠️  Pipeline still not healthy, may have other issues');
    }
    
  } catch (error) {
    console.error('❌ Reset test failed:', error.message);
    console.error('   Stack:', error.stack);
  }
}

resetAndTest();