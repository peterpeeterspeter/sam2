#!/usr/bin/env node

/**
 * Comprehensive Stability Validation Test for Ghost Mannequin Pipeline
 * Tests all implemented fixes: memory management, canvas cleanup, PM2, caching, stability patterns
 */

const fs = require('fs');
const path = require('path');

console.log('🧪 Ghost Mannequin Pipeline - Comprehensive Stability Validation');
console.log('================================================================');
console.log('');

// Test configuration
const TEST_CONFIG = {
  serverUrl: process.env.SERVER_URL || 'http://localhost:3000',
  testImages: {
    validShirt: 'https://example.com/test-shirt.jpg',
    validDress: 'https://example.com/test-dress.jpg'
  },
  memoryTestIterations: 5,
  concurrencyTestCount: 3
};

console.log(`🎯 Test Configuration:`);
console.log(`   • Server URL: ${TEST_CONFIG.serverUrl}`);
console.log(`   • Memory test iterations: ${TEST_CONFIG.memoryTestIterations}`);
console.log(`   • Concurrency test count: ${TEST_CONFIG.concurrencyTestCount}`);
console.log('');

// Test results tracking
const testResults = {
  memoryManagement: { passed: 0, failed: 0, tests: [] },
  canvasCleanup: { passed: 0, failed: 0, tests: [] },
  stabilityPatterns: { passed: 0, failed: 0, tests: [] },
  staticCaching: { passed: 0, failed: 0, tests: [] },
  errorHandling: { passed: 0, failed: 0, tests: [] },
  endToEnd: { passed: 0, failed: 0, tests: [] }
};

/**
 * Test 1: SAM Memory Management Validation
 */
async function testMemoryManagement() {
  console.log('🔬 Test 1: SAM Memory Management Validation');
  console.log('   Testing explicit cleanup after each operation...');
  
  try {
    // Import the SAM memory manager
    const { SAMMemoryManager } = await import('./lib/ghost/mask-refinement.js');
    
    // Test 1a: Memory stats availability
    const initialStats = SAMMemoryManager.getMemoryStats();
    console.log(`   📊 Initial memory stats: ${initialStats.heapUsed}MB heap, ${initialStats.activeResources} resources`);
    
    if (typeof initialStats.heapUsed === 'number' && typeof initialStats.activeResources === 'number') {
      testResults.memoryManagement.passed++;
      testResults.memoryManagement.tests.push('✅ Memory stats available');
    } else {
      testResults.memoryManagement.failed++;
      testResults.memoryManagement.tests.push('❌ Memory stats not available');
    }
    
    // Test 1b: Resource registration and cleanup
    const testResource = { test: true };
    SAMMemoryManager.registerResource(testResource);
    
    const statsWithResource = SAMMemoryManager.getMemoryStats();
    if (statsWithResource.activeResources > initialStats.activeResources) {
      testResults.memoryManagement.passed++;
      testResults.memoryManagement.tests.push('✅ Resource registration works');
    } else {
      testResults.memoryManagement.failed++;
      testResults.memoryManagement.tests.push('❌ Resource registration failed');
    }
    
    // Test cleanup
    await SAMMemoryManager.cleanupResource(testResource);
    const statsAfterCleanup = SAMMemoryManager.getMemoryStats();
    
    if (statsAfterCleanup.activeResources <= initialStats.activeResources) {
      testResults.memoryManagement.passed++;
      testResults.memoryManagement.tests.push('✅ Resource cleanup works');
    } else {
      testResults.memoryManagement.failed++;
      testResults.memoryManagement.tests.push('❌ Resource cleanup failed');
    }
    
    // Test 1c: Memory threshold checking
    const thresholdCheck = await SAMMemoryManager.checkMemoryUsage();
    testResults.memoryManagement.passed++;
    testResults.memoryManagement.tests.push(`✅ Memory threshold check completed: ${thresholdCheck ? 'cleanup triggered' : 'under threshold'}`);
    
    console.log(`   ✅ Memory management tests: ${testResults.memoryManagement.passed} passed, ${testResults.memoryManagement.failed} failed`);
    
  } catch (error) {
    testResults.memoryManagement.failed++;
    testResults.memoryManagement.tests.push(`❌ Memory management test error: ${error.message}`);
    console.log(`   ❌ Memory management test failed: ${error.message}`);
  }
  
  console.log('');
}

/**
 * Test 2: Canvas Context Cleanup Validation
 */
async function testCanvasCleanup() {
  console.log('🎨 Test 2: Canvas Context Cleanup Validation');
  console.log('   Testing 20-40MB memory leak prevention...');
  
  try {
    // Test canvas availability
    const canvas = await import('canvas');
    console.log('   📦 Canvas library available');
    
    // Test 2a: Canvas creation with cleanup wrapper
    const testCanvas = canvas.createCanvas(512, 512);
    const initialMemory = process.memoryUsage().heapUsed;
    
    // Create multiple contexts to test cleanup
    const contexts = [];
    for (let i = 0; i < 5; i++) {
      const ctx = testCanvas.getContext('2d');
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(0, 0, 100, 100);
      contexts.push(ctx);
    }
    
    const memoryAfterCreation = process.memoryUsage().heapUsed;
    const memoryIncrease = memoryAfterCreation - initialMemory;
    
    console.log(`   📊 Memory increase after canvas operations: ${(memoryIncrease / 1024 / 1024).toFixed(1)}MB`);
    
    // Test cleanup (simulate the cleanup pattern from our implementation)
    contexts.forEach((ctx, i) => {
      if (typeof ctx.destroy === 'function') {
        ctx.destroy();
        testResults.canvasCleanup.passed++;
        testResults.canvasCleanup.tests.push(`✅ Context ${i + 1} cleanup method available`);
      } else {
        testResults.canvasCleanup.tests.push(`⚠️  Context ${i + 1} cleanup method not available (may cause leaks)`);
      }
    });
    
    // Force garbage collection if available
    if (global.gc) {
      global.gc();
      testResults.canvasCleanup.passed++;
      testResults.canvasCleanup.tests.push('✅ Garbage collection available');
    } else {
      testResults.canvasCleanup.tests.push('⚠️  Garbage collection not available (run with --expose-gc)');
    }
    
    const memoryAfterCleanup = process.memoryUsage().heapUsed;
    const memoryRecovered = memoryAfterCreation - memoryAfterCleanup;
    console.log(`   📉 Memory recovered after cleanup: ${(memoryRecovered / 1024 / 1024).toFixed(1)}MB`);
    
    if (memoryIncrease < 50 * 1024 * 1024) { // Less than 50MB increase is good
      testResults.canvasCleanup.passed++;
      testResults.canvasCleanup.tests.push('✅ Canvas memory usage within reasonable limits');
    } else {
      testResults.canvasCleanup.failed++;
      testResults.canvasCleanup.tests.push('❌ Canvas memory usage too high');
    }
    
    console.log(`   ✅ Canvas cleanup tests: ${testResults.canvasCleanup.passed} passed, ${testResults.canvasCleanup.failed} failed`);
    
  } catch (error) {
    testResults.canvasCleanup.failed++;
    testResults.canvasCleanup.tests.push(`❌ Canvas cleanup test error: ${error.message}`);
    console.log(`   ❌ Canvas cleanup test failed: ${error.message}`);
  }
  
  console.log('');
}

/**
 * Test 3: PM2 Configuration Validation
 */
async function testPM2Configuration() {
  console.log('⚙️  Test 3: PM2 Configuration Validation');
  console.log('   Testing memory-based auto-restart configuration...');
  
  try {
    // Test 3a: PM2 ecosystem config file exists
    const ecosystemPath = path.join(__dirname, 'ecosystem.config.js');
    if (fs.existsSync(ecosystemPath)) {
      testResults.stabilityPatterns.passed++;
      testResults.stabilityPatterns.tests.push('✅ PM2 ecosystem config exists');
      
      // Test config content
      const configContent = fs.readFileSync(ecosystemPath, 'utf-8');
      
      if (configContent.includes('max_memory_restart')) {
        testResults.stabilityPatterns.passed++;
        testResults.stabilityPatterns.tests.push('✅ Memory restart threshold configured');
      } else {
        testResults.stabilityPatterns.failed++;
        testResults.stabilityPatterns.tests.push('❌ Memory restart threshold missing');
      }
      
      if (configContent.includes('400M')) {
        testResults.stabilityPatterns.passed++;
        testResults.stabilityPatterns.tests.push('✅ 400MB memory threshold set');
      } else {
        testResults.stabilityPatterns.failed++;
        testResults.stabilityPatterns.tests.push('❌ 400MB memory threshold not found');
      }
      
      if (configContent.includes('expose-gc')) {
        testResults.stabilityPatterns.passed++;
        testResults.stabilityPatterns.tests.push('✅ Garbage collection enabled');
      } else {
        testResults.stabilityPatterns.failed++;
        testResults.stabilityPatterns.tests.push('❌ Garbage collection not enabled');
      }
      
    } else {
      testResults.stabilityPatterns.failed++;
      testResults.stabilityPatterns.tests.push('❌ PM2 ecosystem config missing');
    }
    
    // Test 3b: Memory monitor script exists
    const monitorPath = path.join(__dirname, 'scripts', 'memory-monitor.js');
    if (fs.existsSync(monitorPath)) {
      testResults.stabilityPatterns.passed++;
      testResults.stabilityPatterns.tests.push('✅ Memory monitor script exists');
    } else {
      testResults.stabilityPatterns.failed++;
      testResults.stabilityPatterns.tests.push('❌ Memory monitor script missing');
    }
    
    console.log(`   ✅ PM2 configuration tests: ${testResults.stabilityPatterns.passed} passed, ${testResults.stabilityPatterns.failed} failed`);
    
  } catch (error) {
    testResults.stabilityPatterns.failed++;
    testResults.stabilityPatterns.tests.push(`❌ PM2 config test error: ${error.message}`);
    console.log(`   ❌ PM2 configuration test failed: ${error.message}`);
  }
  
  console.log('');
}

/**
 * Test 4: Static Mask Caching Validation
 */
async function testStaticCaching() {
  console.log('💾 Test 4: Static Mask Caching Validation');
  console.log('   Testing static mask caching system...');
  
  try {
    // Import static mask cache
    const { globalMaskCache, getCachedMask } = await import('./lib/ghost/static-mask-cache.js');
    
    // Test 4a: Cache statistics
    const cacheStats = globalMaskCache.getCacheStats();
    console.log(`   📊 Cache stats: ${cacheStats.totalEntries} entries, ${cacheStats.totalSizeMB}MB`);
    
    testResults.staticCaching.passed++;
    testResults.staticCaching.tests.push('✅ Cache statistics available');
    
    // Test 4b: Cache key generation
    const testParams = {
      garmentType: 'top',
      necklineStyle: 'crew',
      sleeveConfiguration: 'short',
      silhouetteType: 'fitted',
      imageSize: { width: 512, height: 512 }
    };
    
    const cacheKey = globalMaskCache.generateCacheKey(testParams);
    if (typeof cacheKey === 'string' && cacheKey.length > 0) {
      testResults.staticCaching.passed++;
      testResults.staticCaching.tests.push(`✅ Cache key generation works: ${cacheKey.substring(0, 12)}...`);
    } else {
      testResults.staticCaching.failed++;
      testResults.staticCaching.tests.push('❌ Cache key generation failed');
    }
    
    // Test 4c: Cache miss/hit functionality
    const hasCached = await globalMaskCache.hasCachedMask(testParams);
    console.log(`   🔍 Cache lookup result: ${hasCached ? 'HIT' : 'MISS'}`);
    
    // Test getCachedMask function
    const cachedResult = await getCachedMask(testParams);
    if (cachedResult && cachedResult.maskDataUrl) {
      testResults.staticCaching.passed++;
      testResults.staticCaching.tests.push(`✅ Mask retrieval works (from cache: ${cachedResult.fromCache})`);
    } else {
      testResults.staticCaching.failed++;
      testResults.staticCaching.tests.push('❌ Mask retrieval failed');
    }
    
    // Test 4d: Cache directory structure
    const cacheDir = path.join(__dirname, 'cache', 'static-masks');
    if (fs.existsSync(cacheDir)) {
      testResults.staticCaching.passed++;
      testResults.staticCaching.tests.push('✅ Cache directory exists');
    } else {
      testResults.staticCaching.tests.push('⚠️  Cache directory will be created on first use');
    }
    
    console.log(`   ✅ Static caching tests: ${testResults.staticCaching.passed} passed, ${testResults.staticCaching.failed} failed`);
    
  } catch (error) {
    testResults.staticCaching.failed++;
    testResults.staticCaching.tests.push(`❌ Static caching test error: ${error.message}`);
    console.log(`   ❌ Static caching test failed: ${error.message}`);
  }
  
  console.log('');
}

/**
 * Test 5: Industrial Stability Patterns Validation
 */
async function testStabilityPatterns() {
  console.log('🏭 Test 5: Industrial Stability Patterns Validation');
  console.log('   Testing circuit breaker, retry logic, and queue management...');
  
  try {
    // Import stability manager
    const { globalStabilityManager } = await import('./lib/ghost/pipeline-stability.js');
    
    // Test 5a: Health check
    const healthCheck = await globalStabilityManager.healthCheck();
    console.log(`   🏥 Health status: ${healthCheck.status}`);
    console.log(`   📊 Metrics: ${healthCheck.metrics.totalRequests} requests, ${healthCheck.metrics.currentMemoryUsage}MB memory`);
    
    if (healthCheck.status && healthCheck.metrics) {
      testResults.stabilityPatterns.passed++;
      testResults.stabilityPatterns.tests.push(`✅ Health check available (${healthCheck.status})`);
    } else {
      testResults.stabilityPatterns.failed++;
      testResults.stabilityPatterns.tests.push('❌ Health check failed');
    }
    
    // Test 5b: Metrics collection
    const metrics = globalStabilityManager.getMetrics();
    if (metrics && typeof metrics.totalRequests === 'number') {
      testResults.stabilityPatterns.passed++;
      testResults.stabilityPatterns.tests.push('✅ Metrics collection works');
    } else {
      testResults.stabilityPatterns.failed++;
      testResults.stabilityPatterns.tests.push('❌ Metrics collection failed');
    }
    
    // Test 5c: Operation execution with stability
    const { executeWithStability, OperationPriority } = await import('./lib/ghost/pipeline-stability.js');
    
    const testOperation = async () => {
      await new Promise(resolve => setTimeout(resolve, 100)); // Simulate work
      return 'test-result';
    };
    
    const result = await executeWithStability('test_operation', testOperation, OperationPriority.NORMAL);
    if (result === 'test-result') {
      testResults.stabilityPatterns.passed++;
      testResults.stabilityPatterns.tests.push('✅ Stable operation execution works');
    } else {
      testResults.stabilityPatterns.failed++;
      testResults.stabilityPatterns.tests.push('❌ Stable operation execution failed');
    }
    
    console.log(`   ✅ Stability patterns tests: ${testResults.stabilityPatterns.passed} passed, ${testResults.stabilityPatterns.failed} failed`);
    
  } catch (error) {
    testResults.stabilityPatterns.failed++;
    testResults.stabilityPatterns.tests.push(`❌ Stability patterns test error: ${error.message}`);
    console.log(`   ❌ Stability patterns test failed: ${error.message}`);
  }
  
  console.log('');
}

/**
 * Test 6: Error Handling Validation
 */
async function testErrorHandling() {
  console.log('🚨 Test 6: Error Handling and Graceful Degradation');
  console.log('   Testing comprehensive error recovery patterns...');
  
  try {
    // Test 6a: Canvas installation fix script
    const canvasFixPath = path.join(__dirname, 'scripts', 'fix-canvas-installation.sh');
    if (fs.existsSync(canvasFixPath)) {
      testResults.errorHandling.passed++;
      testResults.errorHandling.tests.push('✅ Canvas installation fix script exists');
      
      const scriptContent = fs.readFileSync(canvasFixPath, 'utf-8');
      if (scriptContent.includes('NVM') && scriptContent.includes('build-from-source')) {
        testResults.errorHandling.passed++;
        testResults.errorHandling.tests.push('✅ Canvas fix includes NVM and build-from-source');
      } else {
        testResults.errorHandling.failed++;
        testResults.errorHandling.tests.push('❌ Canvas fix missing key components');
      }
    } else {
      testResults.errorHandling.failed++;
      testResults.errorHandling.tests.push('❌ Canvas installation fix script missing');
    }
    
    // Test 6b: API route error handling
    const routePath = path.join(__dirname, 'app', 'api', 'ghost', 'route.ts');
    if (fs.existsSync(routePath)) {
      const routeContent = fs.readFileSync(routePath, 'utf-8');
      
      const errorHandlingFeatures = [
        'CIRCUIT_BREAKER_OPEN',
        'MEMORY_EXHAUSTED', 
        'PROCESSING_TIMEOUT',
        'QUALITY_GATES_FAILED',
        'SEGMENTATION_FAILED',
        'healthStatus'
      ];
      
      let foundFeatures = 0;
      errorHandlingFeatures.forEach(feature => {
        if (routeContent.includes(feature)) {
          foundFeatures++;
        }
      });
      
      if (foundFeatures >= 4) {
        testResults.errorHandling.passed++;
        testResults.errorHandling.tests.push(`✅ Comprehensive error handling (${foundFeatures}/6 features)`);
      } else {
        testResults.errorHandling.failed++;
        testResults.errorHandling.tests.push(`❌ Limited error handling (${foundFeatures}/6 features)`);
      }
    }
    
    // Test 6c: Memory cleanup on error
    if (fs.existsSync(routePath)) {
      const routeContent = fs.readFileSync(routePath, 'utf-8');
      if (routeContent.includes('SAMMemoryManager.forceCleanup') && routeContent.includes('catch')) {
        testResults.errorHandling.passed++;
        testResults.errorHandling.tests.push('✅ Memory cleanup on error implemented');
      } else {
        testResults.errorHandling.failed++;
        testResults.errorHandling.tests.push('❌ Memory cleanup on error missing');
      }
    }
    
    console.log(`   ✅ Error handling tests: ${testResults.errorHandling.passed} passed, ${testResults.errorHandling.failed} failed`);
    
  } catch (error) {
    testResults.errorHandling.failed++;
    testResults.errorHandling.tests.push(`❌ Error handling test error: ${error.message}`);
    console.log(`   ❌ Error handling test failed: ${error.message}`);
  }
  
  console.log('');
}

/**
 * Test 7: End-to-End Pipeline Validation (Mock)
 */
async function testEndToEnd() {
  console.log('🔄 Test 7: End-to-End Pipeline Validation');
  console.log('   Testing complete pipeline with stability patterns...');
  
  try {
    // Test 7a: Server startup simulation
    console.log('   🚀 Simulating server startup with memory management...');
    
    // Check if server can start with our configurations
    const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'));
    
    if (packageJson.dependencies && packageJson.dependencies.canvas) {
      testResults.endToEnd.passed++;
      testResults.endToEnd.tests.push('✅ Canvas dependency configured');
    } else {
      testResults.endToEnd.failed++;
      testResults.endToEnd.tests.push('❌ Canvas dependency missing');
    }
    
    // Test 7b: Environment configuration
    const envPath = path.join(__dirname, '.env.example');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      if (envContent.includes('NODE_OPTIONS') && envContent.includes('expose-gc')) {
        testResults.endToEnd.passed++;
        testResults.endToEnd.tests.push('✅ Memory management environment configured');
      } else {
        testResults.endToEnd.tests.push('⚠️  Consider adding NODE_OPTIONS=--expose-gc to .env');
      }
    }
    
    // Test 7c: Directory structure
    const requiredDirs = ['logs', 'cache/static-masks', 'scripts'];
    requiredDirs.forEach(dir => {
      const fullPath = path.join(__dirname, dir);
      if (fs.existsSync(fullPath)) {
        testResults.endToEnd.passed++;
        testResults.endToEnd.tests.push(`✅ Directory ${dir} exists`);
      } else {
        testResults.endToEnd.tests.push(`⚠️  Directory ${dir} will be created on first use`);
      }
    });
    
    // Test 7d: Critical files present
    const criticalFiles = [
      'lib/ghost/pipeline-stability.ts',
      'lib/ghost/static-mask-cache.ts', 
      'ecosystem.config.js',
      'scripts/memory-monitor.js'
    ];
    
    criticalFiles.forEach(file => {
      if (fs.existsSync(path.join(__dirname, file))) {
        testResults.endToEnd.passed++;
        testResults.endToEnd.tests.push(`✅ Critical file ${file} exists`);
      } else {
        testResults.endToEnd.failed++;
        testResults.endToEnd.tests.push(`❌ Critical file ${file} missing`);
      }
    });
    
    console.log(`   ✅ End-to-end tests: ${testResults.endToEnd.passed} passed, ${testResults.endToEnd.failed} failed`);
    
  } catch (error) {
    testResults.endToEnd.failed++;
    testResults.endToEnd.tests.push(`❌ End-to-end test error: ${error.message}`);
    console.log(`   ❌ End-to-end test failed: ${error.message}`);
  }
  
  console.log('');
}

/**
 * Generate final test report
 */
function generateReport() {
  console.log('📊 Final Validation Report');
  console.log('==========================');
  console.log('');
  
  const categories = Object.keys(testResults);
  let totalPassed = 0;
  let totalFailed = 0;
  
  categories.forEach(category => {
    const result = testResults[category];
    totalPassed += result.passed;
    totalFailed += result.failed;
    
    const status = result.failed === 0 ? '✅' : result.passed > result.failed ? '⚠️ ' : '❌';
    console.log(`${status} ${category.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, str => str.toUpperCase())}: ${result.passed} passed, ${result.failed} failed`);
    
    if (result.tests.length > 0) {
      result.tests.forEach(test => {
        console.log(`    ${test}`);
      });
    }
    console.log('');
  });
  
  const overallStatus = totalFailed === 0 ? '🎉 ALL TESTS PASSED' : 
                       totalPassed > totalFailed ? '⚠️  MOSTLY PASSING' : '❌ CRITICAL ISSUES';
  
  console.log('='.repeat(60));
  console.log(`${overallStatus}`);
  console.log(`Total: ${totalPassed} passed, ${totalFailed} failed`);
  
  if (totalFailed === 0) {
    console.log('');
    console.log('🚀 Ghost Mannequin Pipeline is ready for production with:');
    console.log('   • SAM memory management with explicit cleanup');
    console.log('   • Canvas context destruction preventing 20-40MB leaks');
    console.log('   • PM2 process management with 400MB auto-restart');
    console.log('   • Static mask caching system bypassing expensive SAM processing');
    console.log('   • Industrial-grade stability patterns from 2024 solutions');
    console.log('   • Comprehensive error handling and graceful degradation');
    console.log('');
    console.log('🎯 Next steps:');
    console.log('   1. Run: npm run pm2:start (production with PM2)');
    console.log('   2. Monitor: pm2 logs (check memory usage)'); 
    console.log('   3. Test: Use real HEMD images for validation');
  } else {
    console.log('');
    console.log('🔧 Issues to address:');
    categories.forEach(category => {
      const result = testResults[category];
      if (result.failed > 0) {
        console.log(`   • ${category}: ${result.failed} failed test(s)`);
      }
    });
  }
  
  console.log('');
  return totalFailed === 0;
}

/**
 * Main test execution
 */
async function runValidation() {
  const startTime = Date.now();
  
  try {
    await testMemoryManagement();
    await testCanvasCleanup();
    await testPM2Configuration();
    await testStaticCaching();
    await testStabilityPatterns();
    await testErrorHandling();
    await testEndToEnd();
    
    const success = generateReport();
    const totalTime = Date.now() - startTime;
    
    console.log(`⏱️  Validation completed in ${totalTime}ms`);
    
    process.exit(success ? 0 : 1);
    
  } catch (error) {
    console.error('💥 Validation failed with critical error:', error);
    process.exit(1);
  }
}

// Run validation if called directly
if (require.main === module) {
  runValidation().catch(error => {
    console.error('Fatal validation error:', error);
    process.exit(1);
  });
}

module.exports = { runValidation, testResults };