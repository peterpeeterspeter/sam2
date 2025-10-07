#!/usr/bin/env node

/**
 * Reset Circuit Breaker Script
 * Manually resets the circuit breaker to CLOSED state for testing
 */

const { globalStabilityManager } = require('./lib/ghost/pipeline-stability.ts');

async function resetCircuitBreaker() {
  console.log('🔄 Resetting circuit breaker...');
  
  try {
    // Reset the circuit breaker
    globalStabilityManager.resetCircuitBreaker();
    
    // Verify health status
    const healthStatus = await globalStabilityManager.healthCheck();
    console.log(`✅ Circuit breaker reset complete`);
    console.log(`   Health status: ${healthStatus.status}`);
    console.log(`   Circuit breaker state: ${healthStatus.metrics.circuitBreakerState}`);
    console.log(`   Total requests: ${healthStatus.metrics.totalRequests}`);
    console.log(`   Failed requests: ${healthStatus.metrics.failedRequests}`);
    
  } catch (error) {
    console.error('❌ Failed to reset circuit breaker:', error.message);
  }
}

resetCircuitBreaker();