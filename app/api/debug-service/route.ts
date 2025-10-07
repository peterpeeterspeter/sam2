/**
 * Debug Service Instantiation Endpoint
 * Test exactly where the Replicate service fails
 */

import { NextResponse } from "next/server";

export async function POST() {
  const diagnostics = {
    timestamp: new Date().toISOString(),
    environment: {
      NODE_ENV: process.env.NODE_ENV,
      GROUNDED_SAM_API_KEY: process.env.GROUNDED_SAM_API_KEY ? 'Present' : 'Missing',
      keyLength: process.env.GROUNDED_SAM_API_KEY?.length || 0
    },
    tests: [] as any[]
  };

  console.log('[Debug] Starting service instantiation diagnostics...');

  // Test 1: Import attempt
  try {
    console.log('[Debug] Step 1: Testing import...');
    const { createReplicateService } = await import('../../../lib/services/replicate');
    diagnostics.tests.push({
      step: 'import',
      status: 'success',
      message: 'Import successful'
    });
    console.log('[Debug] ✅ Import successful');

    // Test 2: Service creation
    try {
      console.log('[Debug] Step 2: Testing service creation...');
      const service = createReplicateService(process.env.GROUNDED_SAM_API_KEY);
      diagnostics.tests.push({
        step: 'service_creation',
        status: 'success',
        message: 'Service created successfully',
        serviceType: typeof service
      });
      console.log('[Debug] ✅ Service creation successful');

      // Test 3: Simple API test (just create prediction, don't wait)
      try {
        console.log('[Debug] Step 3: Testing API accessibility...');
        
        // Test with minimal payload to check authentication
        const testResult = await service.runGroundingDino({
          image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQIHWNgAAIAAAUAAY27m/MAAAAASUVORK5CYII=',
          query: 'test',
          box_threshold: 0.5,
          text_threshold: 0.5,
          show_visualisation: false
        });
        
        diagnostics.tests.push({
          step: 'api_test',
          status: 'success',
          message: 'API call successful',
          detectionCount: testResult.detections?.length || 0
        });
        console.log('[Debug] ✅ API test successful');

      } catch (apiError) {
        const error = apiError instanceof Error ? apiError : new Error(String(apiError));
        diagnostics.tests.push({
          step: 'api_test',
          status: 'failed',
          message: error.message,
          errorName: error.name,
          errorCode: (error as any).code
        });
        console.error('[Debug] ❌ API test failed:', error.message);
      }

    } catch (serviceError) {
      const error = serviceError instanceof Error ? serviceError : new Error(String(serviceError));
      diagnostics.tests.push({
        step: 'service_creation',
        status: 'failed',
        message: error.message,
        errorName: error.name,
        errorCode: (error as any).code
      });
      console.error('[Debug] ❌ Service creation failed:', error.message);
    }

  } catch (importError) {
    const error = importError instanceof Error ? importError : new Error(String(importError));
    diagnostics.tests.push({
      step: 'import',
      status: 'failed',
      message: error.message,
      errorName: error.name,
      errorCode: (error as any).code
    });
    console.error('[Debug] ❌ Import failed:', error.message);
  }

  console.log('[Debug] Diagnostics complete:', diagnostics);

  return NextResponse.json(diagnostics);
}