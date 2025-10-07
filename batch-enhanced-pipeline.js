const fs = require('fs');
const path = require('path');

// Batch Enhanced Pipeline Runner
// Executes 10 parallel enhanced pipeline runs for comprehensive testing

const BATCH_SIZE = 10;
const API_ENDPOINT = 'http://localhost:3000/api/ghost/enhanced';
const IMAGE_PATH = './Input/resized/hemd-small.jpg';

async function runSinglePipeline(runNumber) {
  const startTime = Date.now();
  console.log(`🚀 Run ${runNumber}: Starting enhanced pipeline...`);
  
  try {
    // Convert image to base64
    const imageBuffer = fs.readFileSync(IMAGE_PATH);
    const base64Image = imageBuffer.toString('base64');
    const mimeType = 'image/jpeg';
    const dataUrl = `data:${mimeType};base64,${base64Image}`;
    
    const payload = {
      flatlay: dataUrl,
      options: {
        timeoutMs: 300000, // 5 minutes
        enableEnhancedAnalysis: true,
        enableTraditionalPipeline: true,
        qualityMode: 'high'
      }
    };
    
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload)
    });
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const result = await response.json();
    
    // Save result to file
    const filename = `pipeline-result-${Date.now()}-run${runNumber}.json`;
    fs.writeFileSync(filename, JSON.stringify(result, null, 2));
    
    console.log(`✅ Run ${runNumber}: Completed in ${(duration/1000).toFixed(2)}s`);
    console.log(`📁 Run ${runNumber}: Saved to ${filename}`);
    
    return {
      runNumber,
      duration,
      success: true,
      filename,
      result,
      sessionId: result.sessionId,
      status: result.status,
      processingTime: result.metrics?.processingTime,
      renderUrl: result.renderUrl,
      cleanedImageUrl: result.cleanedImageUrl
    };
    
  } catch (error) {
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    console.error(`❌ Run ${runNumber}: Failed after ${(duration/1000).toFixed(2)}s`);
    console.error(`❌ Run ${runNumber}: Error: ${error.message}`);
    
    return {
      runNumber,
      duration,
      success: false,
      error: error.message,
      status: 'failed'
    };
  }
}

async function runBatch() {
  console.log(`🎯 Starting batch processing: ${BATCH_SIZE} enhanced pipeline runs`);
  console.log(`📁 Source image: ${IMAGE_PATH}`);
  console.log(`🔗 API endpoint: ${API_ENDPOINT}`);
  console.log(`⏱️ Timeout per run: 300 seconds`);
  console.log('═'.repeat(80));
  
  const batchStartTime = Date.now();
  
  // Create array of promises for parallel execution
  const promises = [];
  for (let i = 1; i <= BATCH_SIZE; i++) {
    promises.push(runSinglePipeline(i));
  }
  
  // Execute all runs in parallel
  console.log(`🚀 Launching ${BATCH_SIZE} parallel pipeline executions...`);
  const results = await Promise.allSettled(promises);
  
  const batchEndTime = Date.now();
  const totalBatchTime = batchEndTime - batchStartTime;
  
  // Process results
  const successfulRuns = [];
  const failedRuns = [];
  
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      if (result.value.success) {
        successfulRuns.push(result.value);
      } else {
        failedRuns.push(result.value);
      }
    } else {
      failedRuns.push({
        runNumber: index + 1,
        success: false,
        error: result.reason?.message || 'Promise rejected',
        status: 'failed'
      });
    }
  });
  
  // Generate comprehensive statistics
  console.log('═'.repeat(80));
  console.log('📊 BATCH PROCESSING RESULTS');
  console.log('═'.repeat(80));
  
  console.log(`⏱️ Total batch time: ${(totalBatchTime/1000).toFixed(2)}s`);
  console.log(`✅ Successful runs: ${successfulRuns.length}/${BATCH_SIZE}`);
  console.log(`❌ Failed runs: ${failedRuns.length}/${BATCH_SIZE}`);
  console.log(`📈 Success rate: ${((successfulRuns.length/BATCH_SIZE)*100).toFixed(1)}%`);
  
  if (successfulRuns.length > 0) {
    const durations = successfulRuns.map(r => r.duration);
    const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
    const minDuration = Math.min(...durations);
    const maxDuration = Math.max(...durations);
    
    console.log('\n📊 TIMING STATISTICS (successful runs):');
    console.log(`   Average: ${(avgDuration/1000).toFixed(2)}s`);
    console.log(`   Minimum: ${(minDuration/1000).toFixed(2)}s`);
    console.log(`   Maximum: ${(maxDuration/1000).toFixed(2)}s`);
    
    console.log('\n🖼️ GENERATED ASSETS:');
    successfulRuns.forEach(run => {
      console.log(`   Run ${run.runNumber}:`);
      console.log(`     🎨 Ghost Mannequin: ${run.renderUrl}`);
      console.log(`     🧹 Background Removed: ${run.cleanedImageUrl}`);
      console.log(`     📁 Result File: ${run.filename}`);
    });
  }
  
  if (failedRuns.length > 0) {
    console.log('\n❌ FAILED RUNS:');
    failedRuns.forEach(run => {
      console.log(`   Run ${run.runNumber}: ${run.error}`);
    });
  }
  
  // Save batch summary
  const batchSummary = {
    batchSize: BATCH_SIZE,
    totalBatchTime,
    successCount: successfulRuns.length,
    failCount: failedRuns.length,
    successRate: (successfulRuns.length/BATCH_SIZE)*100,
    successfulRuns,
    failedRuns,
    statistics: successfulRuns.length > 0 ? {
      averageDuration: successfulRuns.reduce((a, b) => a + b.duration, 0) / successfulRuns.length,
      minDuration: Math.min(...successfulRuns.map(r => r.duration)),
      maxDuration: Math.max(...successfulRuns.map(r => r.duration))
    } : null,
    timestamp: new Date().toISOString()
  };
  
  const summaryFilename = `batch-summary-${Date.now()}.json`;
  fs.writeFileSync(summaryFilename, JSON.stringify(batchSummary, null, 2));
  console.log(`\n📊 Batch summary saved to: ${summaryFilename}`);
  
  console.log('═'.repeat(80));
  console.log('🎉 Batch processing completed!');
  
  return batchSummary;
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n⚠️ Batch processing interrupted by user');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n⚠️ Batch processing terminated');
  process.exit(0);
});

// Run the batch
runBatch().catch(error => {
  console.error('💥 Batch processing failed:', error);
  process.exit(1);
});