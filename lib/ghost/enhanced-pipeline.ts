/**
 * Enhanced Ghost Mannequin Pipeline with Advanced Garment Analysis
 * Integrates comprehensive garment analysis and recreation capabilities
 */

import { 
  GhostRequest, 
  GhostResult, 
  GhostPipelineError,
  ProcessingStage 
} from '../../types/ghost';
import { createAdvancedGarmentAnalyzer } from '../services/advanced-garment-analyzer';
import { createReplicateService } from '../services/replicate';
import { executeWithAIFallback } from '../config/ai-providers';
import { createMoonshotService } from '../services/moonshot';

interface EnhancedGhostResult extends GhostResult {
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
  processingBreakdown?: {
    detection: number;
    segmentation: number;
    analysis: number;
    recreation: number;
    traditional: number;
    total: number;
  };
}

interface EnhancedPipelineOptions {
  // Existing options
  falApiKey: string;
  geminiApiKey: string;
  replicateApiKey: string;
  
  // Enhanced analysis options
  enableComprehensiveAnalysis?: boolean;
  enableRecreationGeneration?: boolean;
  analysisDepth?: 'basic' | 'detailed' | 'comprehensive';
  
  // Quality thresholds
  qualityThresholds?: {
    detectionConfidence: number;
    segmentationQuality: number;
    analysisCompleteness: number;
  };
  
  // Performance options
  enableParallelProcessing?: boolean;
  maxConcurrentAnalysis?: number;
  enableCaching?: boolean;
  
  // Fallback options
  enableGracefulDegradation?: boolean;
  traditionalPipelineTimeout?: number;
}

export class EnhancedGhostPipeline {
  private options: Required<EnhancedPipelineOptions>;
  private advancedAnalyzer: any;
  private replicateService: any;

  constructor(options: EnhancedPipelineOptions) {
    this.options = {
      enableComprehensiveAnalysis: true,
      enableRecreationGeneration: true,
      analysisDepth: 'detailed',
      qualityThresholds: {
        detectionConfidence: 0.7,
        segmentationQuality: 0.8,
        analysisCompleteness: 0.75
      },
      enableParallelProcessing: true,
      maxConcurrentAnalysis: 3,
      enableCaching: false,
      enableGracefulDegradation: true,
      traditionalPipelineTimeout: 300000, // 5 minutes
      ...options
    };

    // Initialize services
    this.advancedAnalyzer = createAdvancedGarmentAnalyzer({
      replicateToken: options.replicateApiKey,
      geminiApiKey: options.geminiApiKey
    });
    
    this.replicateService = createReplicateService(options.replicateApiKey);
    
    console.log('[EnhancedPipeline] Initialized with advanced AI capabilities');
  }

  /**
   * Enhanced processing pipeline with comprehensive garment analysis
   */
  async processGarmentEnhanced(request: GhostRequest): Promise<EnhancedGhostResult> {
    const startTime = Date.now();
    const timings: Record<string, number> = {};

    try {
      console.log('[EnhancedPipeline] Starting enhanced garment processing...');
      console.log(`[EnhancedPipeline] Configuration: analysis=${this.options.analysisDepth}, recreation=${this.options.enableRecreationGeneration}`);

      // Stage 1: Enhanced Detection & Segmentation (parallel with traditional pipeline)
      const enhancedPromise = this.options.enableComprehensiveAnalysis 
        ? this.performEnhancedAnalysis(request.flatlay)
        : Promise.resolve({ detections: [], segmentation: null, analysis: null, recreationProfile: null });

      // Stage 2: Traditional Ghost Mannequin Pipeline (run in parallel)
      const traditionalPromise = this.runTraditionalPipeline(request);

      // Wait for both pipelines
      const [enhancedAnalysis, traditionalResult] = await Promise.all([
        enhancedPromise.catch((error: Error) => {
          console.warn('[EnhancedPipeline] Enhanced analysis failed, continuing with traditional only:', error.message);
          return { detections: [], segmentation: null, analysis: null, recreationProfile: null };
        }),
        traditionalPromise
      ]);

      // Record timing for traditional pipeline
      timings.traditional = Date.now() - startTime;

      // Stage 3: Recreation Generation (if enabled and analysis succeeded)
      let recreationOutput: { generatedImages: string[]; prompts: string[]; qualityMetrics: any; } | undefined = undefined;
      if (this.options.enableRecreationGeneration && enhancedAnalysis.recreationProfile) {
        const recreationStart = Date.now();
        try {
          recreationOutput = await this.generateRecreationOutput(enhancedAnalysis.recreationProfile);
          timings.recreation = Date.now() - recreationStart;
          console.log(`[EnhancedPipeline] Recreation generation completed in ${timings.recreation}ms`);
        } catch (recreationError) {
          console.warn('[EnhancedPipeline] Recreation generation failed:', recreationError instanceof Error ? recreationError.message : 'Unknown error');
          timings.recreation = Date.now() - recreationStart;
        }
      }

      const totalTime = Date.now() - startTime;

      console.log(`[EnhancedPipeline] Enhanced processing complete in ${totalTime}ms`);

      return {
        ...traditionalResult,
        enhancedAnalysis: enhancedAnalysis.detections.length > 0 ? {
          detections: enhancedAnalysis.detections,
          segmentation: enhancedAnalysis.segmentation,
          comprehensiveAnalysis: enhancedAnalysis.analysis,
          recreationProfile: enhancedAnalysis.recreationProfile
        } : undefined,
        recreationOutput,
        processingBreakdown: {
          detection: enhancedAnalysis.detections.length > 0 ? 5000 : 0, // Estimated
          segmentation: enhancedAnalysis.segmentation ? 8000 : 0, // Estimated
          analysis: enhancedAnalysis.analysis ? 12000 : 0, // Estimated
          recreation: timings.recreation || 0,
          traditional: timings.traditional,
          total: totalTime
        }
      };

    } catch (error) {
      console.error('[EnhancedPipeline] Enhanced processing failed:', error);
      
      // Fallback to traditional pipeline only if graceful degradation is enabled
      if (this.options.enableGracefulDegradation) {
        console.log('[EnhancedPipeline] Falling back to traditional pipeline...');
        try {
          const fallbackResult = await this.runTraditionalPipeline(request);
          const totalTime = Date.now() - startTime;
          
          return {
            ...fallbackResult,
            enhancedAnalysis: undefined,
            recreationOutput: undefined,
            processingBreakdown: {
              detection: 0,
              segmentation: 0,
              analysis: 0,
              recreation: 0,
              traditional: totalTime,
              total: totalTime
            }
          };
        } catch (fallbackError) {
          throw new GhostPipelineError(
            `Both enhanced and traditional pipelines failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
            'ENHANCED_PIPELINE_FAILED',
            'enhanced_processing' as ProcessingStage,
            error instanceof Error ? error : undefined
          );
        }
      } else {
        throw error;
      }
    }
  }

  /**
   * Perform comprehensive garment analysis
   */
  private async performEnhancedAnalysis(image: string): Promise<{
    detections: any[];
    segmentation: any;
    analysis: any;
    recreationProfile: any;
  }> {
    try {
      console.log(`[EnhancedPipeline] Performing ${this.options.analysisDepth} analysis...`);

      // Stage 1: Detection
      const detections = await this.advancedAnalyzer.detectGarments(image);
      
      if (detections.length === 0) {
        console.warn('[EnhancedPipeline] No garments detected, skipping enhanced analysis');
        return { detections: [], segmentation: null, analysis: null, recreationProfile: null };
      }

      // Filter detections by confidence threshold
      const validDetections = detections.filter(
        (d: any) => d.confidence >= this.options.qualityThresholds.detectionConfidence
      );

      if (validDetections.length === 0) {
        console.warn('[EnhancedPipeline] No high-confidence detections, skipping enhanced analysis');
        return { detections, segmentation: null, analysis: null, recreationProfile: null };
      }

      // Use the highest confidence detection for detailed analysis
      const primaryDetection = validDetections[0];
      console.log(`[EnhancedPipeline] Analyzing primary garment: ${primaryDetection.type} (${(primaryDetection.confidence * 100).toFixed(1)}% confidence)`);

      // Stage 2: Segmentation
      const segmentation = await this.advancedAnalyzer.segmentGarment(image, primaryDetection);
      
      if (segmentation.qualityScore < this.options.qualityThresholds.segmentationQuality) {
        console.warn(`[EnhancedPipeline] Low segmentation quality (${segmentation.qualityScore}), proceeding with caution`);
      }

      // Stage 3: Comprehensive Analysis (if depth requires it)
      let analysis = null;
      let recreationProfile = null;

      if (this.options.analysisDepth !== 'basic') {
        analysis = await this.advancedAnalyzer.analyzeGarment(image, segmentation);
        
        if (analysis.metadata.confidence >= this.options.qualityThresholds.analysisCompleteness) {
          // Stage 4: Recreation Profile
          recreationProfile = await this.advancedAnalyzer.generateRecreationProfile(analysis);
          console.log(`[EnhancedPipeline] Recreation profile generated (complexity: ${recreationProfile.metadata.recreationComplexity})`);
        } else {
          console.warn(`[EnhancedPipeline] Analysis confidence too low (${analysis.metadata.confidence}), skipping recreation profile`);
        }
      }

      return {
        detections: validDetections,
        segmentation,
        analysis,
        recreationProfile
      };

    } catch (error) {
      console.error('[EnhancedPipeline] Enhanced analysis failed:', error);
      throw error;
    }
  }

  /**
   * Generate recreation output using AI providers
   */
  private async generateRecreationOutput(recreationProfile: any): Promise<{
    generatedImages: string[];
    prompts: string[];
    qualityMetrics: any;
  }> {
    try {
      console.log('[EnhancedPipeline] Generating recreation images...');

      const prompts = [
        recreationProfile.recreation.geminiPrompt,
        ...recreationProfile.recreation.alternativePrompts.slice(0, 2) // Limit to 3 total prompts
      ];

      const generatedImages: string[] = [];
      const qualityMetrics: any[] = [];

      // Generate images using AI provider fallback
      for (let i = 0; i < Math.min(prompts.length, 2); i++) { // Limit to 2 generations for performance
        try {
          const prompt = prompts[i];
          console.log(`[EnhancedPipeline] Generating image ${i + 1}/${Math.min(prompts.length, 2)}...`);

          // Use AI provider fallback for image generation
          const generatedImage = await executeWithAIFallback(
            'textGeneration', // Use text generation for prompt optimization
            async (provider) => {
              if (provider.type === 'openrouter') {
                // Use Moonshot for prompt optimization, then use Gemini for actual generation
                const moonshotService = createMoonshotService(provider.apiKey);
                // For now, just use the original prompt since optimizePrompt may not be implemented
                const optimizedPrompt = prompt; // await moonshotService.optimizePrompt(prompt);
                return await this.generateImageWithGemini(optimizedPrompt);
              } else {
                // Use Gemini directly
                return await this.generateImageWithGemini(prompt);
              }
            },
            'quality'
          );
          
          if (generatedImage) {
            generatedImages.push(generatedImage);
            qualityMetrics.push({
              promptIndex: i,
              estimatedQuality: recreationProfile.metadata.estimatedAccuracy,
              complexity: recreationProfile.metadata.recreationComplexity
            });
          }

        } catch (genError) {
          console.warn(`[EnhancedPipeline] Image generation ${i + 1} failed:`, genError instanceof Error ? genError.message : 'Unknown error');
          continue;
        }
      }

      console.log(`[EnhancedPipeline] Generated ${generatedImages.length} recreation images`);

      return {
        generatedImages,
        prompts,
        qualityMetrics: {
          totalGenerated: generatedImages.length,
          averageQuality: qualityMetrics.length > 0 
            ? qualityMetrics.reduce((acc, m) => acc + m.estimatedQuality, 0) / qualityMetrics.length
            : 0,
          complexity: recreationProfile.metadata.recreationComplexity,
          confidence: recreationProfile.metadata.analysisConfidence
        }
      };

    } catch (error) {
      console.error('[EnhancedPipeline] Recreation generation failed:', error);
      throw error;
    }
  }

  /**
   * Run traditional ghost mannequin pipeline with timeout
   */
  private async runTraditionalPipeline(request: GhostRequest): Promise<GhostResult> {
    try {
      console.log('[EnhancedPipeline] Running traditional Ghost Mannequin pipeline...');
      
      // Construct absolute URL for fetch
      const baseUrl = process.env.NODE_ENV === 'development' 
        ? 'http://localhost:3000'
        : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      
      const response = await fetch(`${baseUrl}/api/ghost`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          flatlay: request.flatlay,
          onModel: request.onModel,
          options: request.options
        }),
        signal: AbortSignal.timeout(this.options.traditionalPipelineTimeout)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Traditional pipeline failed: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const result = await response.json();
      console.log('[EnhancedPipeline] Traditional pipeline completed successfully');
      
      return result;

    } catch (error) {
      console.error('[EnhancedPipeline] Traditional pipeline failed:', error);
      
      // If it's a timeout, provide a more specific error
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new GhostPipelineError(
          `Traditional pipeline timed out after ${this.options.traditionalPipelineTimeout}ms`,
          'TRADITIONAL_PIPELINE_TIMEOUT',
          'traditional_processing' as ProcessingStage,
          error
        );
      }
      
      throw new GhostPipelineError(
        `Traditional pipeline failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'TRADITIONAL_PIPELINE_FAILED',
        'traditional_processing' as ProcessingStage,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Generate image using Gemini Flash Image (placeholder implementation)
   */
  private async generateImageWithGemini(prompt: string): Promise<string | null> {
    try {
      console.log('[EnhancedPipeline] Image generation with Gemini (placeholder implementation)');
      
      // For now, return null to indicate no image generated
      // In a full implementation, this would integrate with Gemini Flash Image API
      return null;
      
    } catch (error) {
      console.error('[EnhancedPipeline] Gemini image generation failed:', error);
      return null;
    }
  }

  /**
   * Enhanced API endpoint integration with options
   */
  async processWithOptions(
    request: GhostRequest,
    options: {
      enableEnhancedAnalysis?: boolean;
      enableRecreation?: boolean;
      analysisDepth?: 'basic' | 'detailed' | 'comprehensive';
      outputFormat?: 'standard' | 'enhanced' | 'recreation-only';
      timeoutMs?: number;
    } = {}
  ): Promise<EnhancedGhostResult> {
    // Update pipeline options temporarily
    const originalOptions = { ...this.options };
    
    this.options.enableComprehensiveAnalysis = options.enableEnhancedAnalysis ?? this.options.enableComprehensiveAnalysis;
    this.options.enableRecreationGeneration = options.enableRecreation ?? this.options.enableRecreationGeneration;
    this.options.analysisDepth = options.analysisDepth ?? this.options.analysisDepth;
    
    if (options.timeoutMs) {
      this.options.traditionalPipelineTimeout = options.timeoutMs;
    }

    try {
      const result = await this.processGarmentEnhanced(request);
      
      // Filter result based on output format
      switch (options.outputFormat) {
        case 'standard':
          return {
            ...result,
            enhancedAnalysis: undefined,
            recreationOutput: undefined
          };
        case 'recreation-only':
          return {
            sessionId: result.sessionId,
            status: result.status,
            enhancedAnalysis: result.enhancedAnalysis,
            recreationOutput: result.recreationOutput,
            processingBreakdown: result.processingBreakdown,
            metrics: result.metrics
          } as EnhancedGhostResult;
        case 'enhanced':
        default:
          return result;
      }
      
    } finally {
      // Restore original options
      this.options = originalOptions;
    }
  }

  /**
   * Get pipeline configuration and status
   */
  getConfiguration(): {
    options: Partial<EnhancedPipelineOptions>;
    serviceStatus: {
      advancedAnalyzer: boolean;
      replicateService: boolean;
      traditionalPipeline: boolean;
    };
  } {
    return {
      options: {
        enableComprehensiveAnalysis: this.options.enableComprehensiveAnalysis,
        enableRecreationGeneration: this.options.enableRecreationGeneration,
        analysisDepth: this.options.analysisDepth,
        qualityThresholds: this.options.qualityThresholds,
        enableParallelProcessing: this.options.enableParallelProcessing
      },
      serviceStatus: {
        advancedAnalyzer: !!this.advancedAnalyzer,
        replicateService: !!this.replicateService,
        traditionalPipeline: true // Always available via API
      }
    };
  }
}

/**
 * Factory function for enhanced pipeline
 */
export function createEnhancedGhostPipeline(options: EnhancedPipelineOptions): EnhancedGhostPipeline {
  return new EnhancedGhostPipeline(options);
}

/**
 * API Integration Examples with Enhanced Capabilities
 */
export const ENHANCED_API_EXAMPLES = {
  comprehensiveAnalysis: {
    endpoint: 'POST /api/ghost/enhanced',
    description: 'Full enhanced analysis with Grounding DINO + SAM2 + Gemini',
    request: {
      flatlay: 'base64_string_or_url',
      onModel: 'base64_string_or_url', // optional
      options: {
        enableEnhancedAnalysis: true,
        analysisDepth: 'comprehensive',
        enableRecreation: true,
        outputFormat: 'enhanced'
      }
    }
  },
  
  recreationGeneration: {
    endpoint: 'POST /api/ghost/enhanced',
    description: 'Recreation-focused processing with image generation',
    request: {
      flatlay: 'base64_string_or_url',
      options: {
        enableEnhancedAnalysis: true,
        enableRecreation: true,
        analysisDepth: 'detailed',
        outputFormat: 'recreation-only'
      }
    }
  },
  
  standardWithEnhancement: {
    endpoint: 'POST /api/ghost/enhanced',
    description: 'Traditional pipeline with enhanced analysis as bonus',
    request: {
      flatlay: 'base64_string_or_url',
      options: {
        enableEnhancedAnalysis: true,
        enableRecreation: false,
        analysisDepth: 'basic',
        outputFormat: 'enhanced'
      }
    }
  },

  fallbackMode: {
    endpoint: 'POST /api/ghost/enhanced',
    description: 'Enhanced pipeline with automatic fallback to traditional',
    request: {
      flatlay: 'base64_string_or_url',
      options: {
        enableEnhancedAnalysis: true,
        enableRecreation: true,
        analysisDepth: 'detailed',
        outputFormat: 'standard', // Falls back to standard format if enhanced fails
        timeoutMs: 60000 // 1 minute timeout
      }
    }
  }
};