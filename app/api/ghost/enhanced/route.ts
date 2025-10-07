/**
 * Enhanced Ghost Mannequin API Route
 * Integrates advanced AI models for comprehensive garment analysis and recreation
 */

import { NextResponse } from "next/server";
import { createEnhancedGhostPipeline } from "@/lib/ghost/enhanced-pipeline";
import { GhostRequest } from "@/types/ghost";

// Configure API route options
export const maxDuration = 300; // 5 minutes for enhanced processing
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface EnhancedRequestBody extends GhostRequest {
  options?: {
    // Traditional options
    preserveLabels?: boolean;
    outputSize?: '1024x1024' | '2048x2048';
    backgroundColor?: 'white' | 'transparent';
    
    // Enhanced analysis options
    enableEnhancedAnalysis?: boolean;
    enableRecreation?: boolean;
    analysisDepth?: 'basic' | 'detailed' | 'comprehensive';
    outputFormat?: 'standard' | 'enhanced' | 'recreation-only';
    
    // Quality thresholds
    qualityThresholds?: {
      detectionConfidence?: number;
      segmentationQuality?: number;
      analysisCompleteness?: number;
    };
    
    // Performance options
    timeoutMs?: number;
    enableParallelProcessing?: boolean;
    enableGracefulDegradation?: boolean;
  };
}

interface EnhancedGhostResponse {
  sessionId: string;
  status: 'completed' | 'partial' | 'failed';
  
  // Traditional outputs
  imageUrl?: string;
  renderUrl?: string;
  cleanedImageUrl?: string;
  
  // Enhanced outputs
  enhancedAnalysis?: {
    detections: any[];
    segmentation: any;
    comprehensiveAnalysis: any;
    recreationProfile: any;
  };
  recreationOutput?: {
    generatedImages: string[];
    prompts: string[];
    qualityMetrics: any;
  };
  
  // Metrics and debugging
  processingBreakdown: {
    detection: number;
    segmentation: number;
    analysis: number;
    recreation: number;
    traditional: number;
    total: number;
  };
  
  // Configuration info
  pipelineConfiguration: {
    enhancedAnalysisEnabled: boolean;
    recreationEnabled: boolean;
    analysisDepth: string;
    fallbackUsed: boolean;
  };
  
  // Standard metrics
  metrics: {
    processingTime: string;
    qualityScore?: number;
    stageTimings: { [stage: string]: number };
  };
  
  // Error handling
  warnings?: string[];
  error?: {
    message: string;
    code: string;
    stage: string;
  };
}

export async function POST(req: Request) {
  const sessionId = crypto.randomUUID();
  const startTime = Date.now();
  const warnings: string[] = [];
  
  try {
    console.log(`[EnhancedAPI] *** ENHANCED PIPELINE ENTRY POINT ***`);
    console.log(`[EnhancedAPI] Session ID: ${sessionId}`);
    
    // Parse request body
    const body: EnhancedRequestBody = await req.json();
    console.log('[EnhancedAPI] Request received with options:', Object.keys(body.options || {}));
    
    // Validate required inputs
    if (!body.flatlay) {
      return NextResponse.json(
        { 
          error: "Missing required field: flatlay",
          sessionId,
          status: "failed"
        },
        { status: 400 }
      );
    }
    
    // Validate API keys
    const falApiKey = process.env.FAL_AI_API_KEY;
    const geminiApiKey = process.env.GEMINI_API_KEY;
    const replicateApiKey = process.env.GROUNDED_SAM_API_KEY;
    
    if (!falApiKey || !geminiApiKey) {
      return NextResponse.json(
        { 
          error: "Missing required API keys for enhanced processing",
          sessionId,
          status: "failed"
        },
        { status: 500 }
      );
    }
    
    if (!replicateApiKey) {
      warnings.push("Replicate API key missing - enhanced analysis will use fallback methods");
    }
    
    // Configure enhanced pipeline
    const pipelineOptions = {
      falApiKey,
      geminiApiKey,
      replicateApiKey: replicateApiKey || 'fallback',
      
      // Enhanced analysis configuration
      enableComprehensiveAnalysis: body.options?.enableEnhancedAnalysis ?? true,
      enableRecreationGeneration: body.options?.enableRecreation ?? false,
      analysisDepth: body.options?.analysisDepth ?? 'detailed',
      
      // Quality thresholds
      qualityThresholds: {
        detectionConfidence: body.options?.qualityThresholds?.detectionConfidence ?? 0.7,
        segmentationQuality: body.options?.qualityThresholds?.segmentationQuality ?? 0.8,
        analysisCompleteness: body.options?.qualityThresholds?.analysisCompleteness ?? 0.75
      },
      
      // Performance options
      enableParallelProcessing: body.options?.enableParallelProcessing ?? true,
      enableGracefulDegradation: body.options?.enableGracefulDegradation ?? true,
      traditionalPipelineTimeout: body.options?.timeoutMs ?? 300000
    };
    
    console.log(`[EnhancedAPI] Pipeline configuration:`);
    console.log(`[EnhancedAPI] - Enhanced Analysis: ${pipelineOptions.enableComprehensiveAnalysis}`);
    console.log(`[EnhancedAPI] - Recreation: ${pipelineOptions.enableRecreationGeneration}`);
    console.log(`[EnhancedAPI] - Analysis Depth: ${pipelineOptions.analysisDepth}`);
    console.log(`[EnhancedAPI] - Parallel Processing: ${pipelineOptions.enableParallelProcessing}`);
    
    // Create enhanced pipeline
    const enhancedPipeline = createEnhancedGhostPipeline(pipelineOptions);
    
    // Build ghost request
    const ghostRequest: GhostRequest = {
      flatlay: body.flatlay,
      onModel: body.onModel,
      options: {
        preserveLabels: body.options?.preserveLabels,
        outputSize: body.options?.outputSize,
        backgroundColor: body.options?.backgroundColor
      }
    };
    
    // Process with enhanced pipeline
    console.log(`[EnhancedAPI] Starting enhanced processing...`);
    const result = await enhancedPipeline.processWithOptions(ghostRequest, {
      enableEnhancedAnalysis: pipelineOptions.enableComprehensiveAnalysis,
      enableRecreation: pipelineOptions.enableRecreationGeneration,
      analysisDepth: pipelineOptions.analysisDepth,
      outputFormat: body.options?.outputFormat ?? 'enhanced',
      timeoutMs: pipelineOptions.traditionalPipelineTimeout
    });
    
    const totalTime = Date.now() - startTime;
    console.log(`[EnhancedAPI] Enhanced processing completed in ${totalTime}ms`);
    
    // Determine status based on results
    let status: 'completed' | 'partial' | 'failed' = 'completed';
    let fallbackUsed = false;
    
    if (!result.enhancedAnalysis && pipelineOptions.enableComprehensiveAnalysis) {
      status = 'partial';
      fallbackUsed = true;
      warnings.push("Enhanced analysis failed - using traditional pipeline only");
    }
    
    if (!result.recreationOutput && pipelineOptions.enableRecreationGeneration) {
      warnings.push("Recreation generation failed or was skipped");
    }
    
    // Build response with corrected field access
    const response: EnhancedGhostResponse = {
      sessionId,
      status,
      
      // Traditional outputs - use correct field names from result
      imageUrl: result.renderUrl || result.imageUrl,
      renderUrl: result.renderUrl,
      cleanedImageUrl: result.artifacts?.b_clean_url,
      
      // Enhanced outputs
      enhancedAnalysis: result.enhancedAnalysis,
      recreationOutput: result.recreationOutput,
      
      // Processing breakdown
      processingBreakdown: result.processingBreakdown || {
        detection: 0,
        segmentation: 0,
        analysis: 0,
        recreation: 0,
        traditional: totalTime,
        total: totalTime
      },
      
      // Configuration info
      pipelineConfiguration: {
        enhancedAnalysisEnabled: pipelineOptions.enableComprehensiveAnalysis,
        recreationEnabled: pipelineOptions.enableRecreationGeneration,
        analysisDepth: pipelineOptions.analysisDepth,
        fallbackUsed
      },
      
      // Standard metrics
      metrics: {
        processingTime: `${(totalTime / 1000).toFixed(2)}s`,
        qualityScore: result.metrics?.qualityDetails?.commercialScore,
        stageTimings: {
          enhanced_detection: result.processingBreakdown?.detection || 0,
          enhanced_segmentation: result.processingBreakdown?.segmentation || 0,
          enhanced_analysis: result.processingBreakdown?.analysis || 0,
          recreation_generation: result.processingBreakdown?.recreation || 0,
          traditional_pipeline: result.processingBreakdown?.traditional || 0
        }
      },
      
      // Warnings
      warnings: warnings.length > 0 ? warnings : undefined
    };
    
    console.log(`[EnhancedAPI] Response status: ${status}`);
    console.log(`[EnhancedAPI] Enhanced analysis: ${!!result.enhancedAnalysis ? 'SUCCESS' : 'SKIPPED/FAILED'}`);
    console.log(`[EnhancedAPI] Recreation output: ${!!result.recreationOutput ? 'SUCCESS' : 'SKIPPED/FAILED'}`);
    console.log(`[EnhancedAPI] Traditional pipeline: ${!!result.renderUrl ? 'SUCCESS' : 'FAILED'}`);
    
    return NextResponse.json(response);
    
  } catch (error) {
    const totalTime = Date.now() - startTime;
    console.error(`[EnhancedAPI] Enhanced pipeline failed after ${totalTime}ms:`, error);
    
    // Enhanced error classification
    let errorCode = 'ENHANCED_PIPELINE_ERROR';
    let stage = 'unknown';
    
    if (error instanceof Error) {
      if (error.message.includes('timeout') || error.message.includes('TIMEOUT')) {
        errorCode = 'PROCESSING_TIMEOUT';
        stage = 'timeout';
      } else if (error.message.includes('detection') || error.message.includes('DETECTION')) {
        errorCode = 'DETECTION_FAILED';
        stage = 'detection';
      } else if (error.message.includes('segmentation') || error.message.includes('SEGMENTATION')) {
        errorCode = 'SEGMENTATION_FAILED';
        stage = 'segmentation';
      } else if (error.message.includes('analysis') || error.message.includes('ANALYSIS')) {
        errorCode = 'ANALYSIS_FAILED';
        stage = 'analysis';
      } else if (error.message.includes('recreation') || error.message.includes('RECREATION')) {
        errorCode = 'RECREATION_FAILED';
        stage = 'recreation';
      } else if (error.message.includes('traditional') || error.message.includes('TRADITIONAL')) {
        errorCode = 'TRADITIONAL_PIPELINE_FAILED';
        stage = 'traditional_pipeline';
      }
    }
    
    const errorResponse: EnhancedGhostResponse = {
      sessionId,
      status: 'failed',
      
      processingBreakdown: {
        detection: 0,
        segmentation: 0,
        analysis: 0,
        recreation: 0,
        traditional: 0,
        total: totalTime
      },
      
      pipelineConfiguration: {
        enhancedAnalysisEnabled: false,
        recreationEnabled: false,
        analysisDepth: 'basic',
        fallbackUsed: true
      },
      
      metrics: {
        processingTime: `${(totalTime / 1000).toFixed(2)}s`,
        stageTimings: {}
      },
      
      error: {
        message: error instanceof Error ? error.message : 'Unknown error',
        code: errorCode,
        stage
      },
      
      warnings
    };
    
    // Return appropriate HTTP status based on error type
    let httpStatus = 500;
    
    if (errorCode === 'PROCESSING_TIMEOUT') {
      httpStatus = 408; // Request Timeout
    } else if (errorCode === 'DETECTION_FAILED' || errorCode === 'SEGMENTATION_FAILED') {
      httpStatus = 422; // Unprocessable Entity
    } else if (error instanceof Error && error.message.includes('Missing')) {
      httpStatus = 400; // Bad Request
    }
    
    return NextResponse.json(errorResponse, { status: httpStatus });
  }
}

// GET endpoint for pipeline status and configuration
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action');
    
    if (action === 'config') {
      // Return pipeline configuration and capabilities
      const config = {
        capabilities: {
          enhancedAnalysis: !!process.env.GROUNDED_SAM_API_KEY,
          recreationGeneration: !!process.env.GOOGLE_API_KEY,
          traditionalPipeline: !!process.env.FAL_KEY && !!process.env.GOOGLE_API_KEY
        },
        supportedOptions: {
          analysisDepth: ['basic', 'detailed', 'comprehensive'],
          outputFormat: ['standard', 'enhanced', 'recreation-only'],
          qualityThresholds: {
            detectionConfidence: { min: 0.1, max: 1.0, default: 0.7 },
            segmentationQuality: { min: 0.1, max: 1.0, default: 0.8 },
            analysisCompleteness: { min: 0.1, max: 1.0, default: 0.75 }
          }
        },
        limits: {
          maxProcessingTime: 300000, // 5 minutes
          maxImageSize: '10MB',
          supportedFormats: ['image/jpeg', 'image/png', 'image/webp']
        }
      };
      
      return NextResponse.json(config);
    }
    
    // Default health check
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '2.1-enhanced',
      services: {
        enhancedAnalysis: !!process.env.GROUNDED_SAM_API_KEY ? 'available' : 'unavailable',
        recreationGeneration: !!process.env.GOOGLE_API_KEY ? 'available' : 'unavailable',
        traditionalPipeline: 'available'
      }
    };
    
    return NextResponse.json(health);
    
  } catch (error) {
    return NextResponse.json(
      { 
        status: 'error', 
        message: error instanceof Error ? error.message : 'Health check failed' 
      },
      { status: 500 }
    );
  }
}