/**
 * Replicate API Service for Grounding DINO + SAM v2
 */

// Simple error class for standalone testing
class GhostPipelineError extends Error {
  constructor(message: string, public code: string, public stage?: string, public originalError?: Error) {
    super(message);
    this.name = 'GhostPipelineError';
  }
}

interface ReplicateConfig {
  apiToken: string;
  baseUrl?: string;
}

interface GroundingDinoInput {
  image: string;
  query: string;
  box_threshold?: number;
  text_threshold?: number;
  show_visualisation?: boolean;
}

interface GroundingDinoOutput {
  detections: Array<{
    box: [number, number, number, number]; // [x1, y1, x2, y2]
    confidence: number;
    label: string;
  }>;
  result_image?: string;
}

interface SAM2Input {
  image: string;
  use_m2m?: boolean;
  points_per_side?: number;
  pred_iou_thresh?: number;
  stability_score_thresh?: number;
}

interface SAM2Output {
  combined_mask: string;
  individual_masks: string[];
}

export class ReplicateService {
  private config: ReplicateConfig;

  constructor(config: ReplicateConfig) {
    this.config = {
      baseUrl: 'https://api.replicate.com/v1',
      ...config
    };
  }

  /**
   * Convert base64 data URL to a format compatible with Grounding DINO
   */
  private async prepareImageForGroundingDino(imageUrl: string): Promise<{url: string, tempFileName?: string}> {
    // Check if it's a base64 data URL
    if (imageUrl.startsWith('data:')) {
      console.log('[Replicate] ⚠️  Base64 data URL detected - converting to public HTTP URL');
      
      try {
        // Import ImgBB service for external hosting
        const { ImgBBService } = await import('../services/imgbb');
        const imgbbService = new ImgBBService();
        
        const publicUrl = await imgbbService.uploadBase64Image(imageUrl, 'grounding_dino_temp');
        console.log('[Replicate] ✅ Base64 converted to public HTTP URL successfully');
        
        return { 
          url: publicUrl, 
          tempFileName: 'temp_image' // We'll need this for cleanup
        };
        
      } catch (conversionError) {
        console.log('[Replicate] ❌ Base64 to HTTP conversion failed:', conversionError);
        console.log('[Replicate] 🔄 Triggering fallback to analytical polygon generation');
        
        throw new GhostPipelineError(
          'Failed to convert base64 to public URL. Falling back to analytical polygon generation.',
          'BASE64_CONVERSION_FAILED',
          'person_detection',
          conversionError instanceof Error ? conversionError : undefined
        );
      }
    }
    
    // Return HTTP/HTTPS URLs as-is
    return { url: imageUrl };
  }

  /**
   * Run Grounding DINO for text-prompted object detection
   */
  async runGroundingDino(input: GroundingDinoInput): Promise<GroundingDinoOutput> {
    let tempFileName: string | undefined;
    
    try {
      console.log(`[Replicate] Running Grounding DINO with query: "${input.query}"`);
      
      // Prepare image URL for Grounding DINO (convert base64 if needed)
      const { url: preparedImageUrl, tempFileName: fileName } = await this.prepareImageForGroundingDino(input.image);
      tempFileName = fileName;
      
      const response = await fetch(`${this.config.baseUrl}/predictions`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${this.config.apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          version: 'adirik/grounding-dino:efd10a8ddc57ea28773327e881ce95e20cc1d734c589f7dd01d2036921ed78aa', // Working model version
          input: {
            image: preparedImageUrl,
            query: input.query,
            box_threshold: input.box_threshold || 0.25,
            text_threshold: input.text_threshold || 0.25,
            show_visualisation: input.show_visualisation || false
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Replicate API error: ${response.status} ${response.statusText}`);
      }

      const prediction = await response.json();
      
      // Poll for completion
      const result = await this.waitForCompletion(prediction.id);
      
      console.log(`[Replicate] Grounding DINO completed with ${result.detections?.length || 0} detections`);
      
      // Clean up temporary file if it was created
      if (tempFileName) {
        this.cleanupTempFile(tempFileName);
      }
      
      return result;
      
    } catch (error) {
      console.error('[Replicate] Grounding DINO failed:', error);
      
      // Clean up temporary file if it was created
      if (tempFileName) {
        this.cleanupTempFile(tempFileName);
      }
      
      throw new GhostPipelineError(
        `Grounding DINO detection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GROUNDING_DINO_FAILED',
        'person_detection',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Clean up temporary uploaded file (async, don't block)
   */
  private cleanupTempFile(fileName: string): void {
    // Run cleanup asynchronously without blocking
    (async () => {
      try {
        const { createGoogleFilesService } = await import('./google-files');
        const filesService = createGoogleFilesService();
        await filesService.deleteFile(fileName);
      } catch (error) {
        console.warn(`[Replicate] Failed to cleanup temp file ${fileName}:`, error);
      }
    })();
  }

  /**
   * Run SAM v2 for image segmentation
   */
  async runSAM2(input: SAM2Input): Promise<SAM2Output> {
    try {
      console.log('[Replicate] Running SAM v2 for segmentation');
      
      const response = await fetch(`${this.config.baseUrl}/predictions`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${this.config.apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          version: 'meta/sam-2:fe97b453a6455861e3bac769b441ca1f1086110da7466dbb65cf1eecfd60dc83', // Working SAM-2 model version
          input: {
            image: input.image,
            use_m2m: input.use_m2m || true,
            points_per_side: input.points_per_side || 32,
            pred_iou_thresh: input.pred_iou_thresh || 0.88,
            stability_score_thresh: input.stability_score_thresh || 0.95
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Replicate API error: ${response.status} ${response.statusText}`);
      }

      const prediction = await response.json();
      
      // Poll for completion
      const result = await this.waitForCompletion(prediction.id);
      
      console.log(`[Replicate] SAM v2 completed with ${result.individual_masks?.length || 0} masks`);
      
      return result;
      
    } catch (error) {
      console.error('[Replicate] SAM v2 failed:', error);
      throw new GhostPipelineError(
        `SAM v2 segmentation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SAM2_FAILED',
        'segmentation',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Wait for prediction completion with polling
   */
  private async waitForCompletion(predictionId: string, timeoutMs: number = 300000): Promise<any> {
    const startTime = Date.now();
    const pollInterval = 1000; // 1 second
    
    while (Date.now() - startTime < timeoutMs) {
      try {
        const response = await fetch(`${this.config.baseUrl}/predictions/${predictionId}`, {
          headers: {
            'Authorization': `Token ${this.config.apiToken}`,
          }
        });

        if (!response.ok) {
          throw new Error(`Poll error: ${response.status} ${response.statusText}`);
        }

        const prediction = await response.json();
        
        if (prediction.status === 'succeeded') {
          return prediction.output;
        }
        
        if (prediction.status === 'failed') {
          throw new Error(`Prediction failed: ${prediction.error}`);
        }
        
        if (prediction.status === 'canceled') {
          throw new Error('Prediction was canceled');
        }
        
        // Still processing, wait and try again
        await new Promise(resolve => setTimeout(resolve, pollInterval));
        
      } catch (error) {
        if (error instanceof Error && error.message.includes('Prediction failed')) {
          throw error;
        }
        // For network errors, continue polling
        console.warn('[Replicate] Poll attempt failed, retrying...', error);
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      }
    }
    
    throw new Error(`Prediction timed out after ${timeoutMs}ms`);
  }

  /**
   * Detect person/skin regions using Grounding DINO
   */
  async detectPersonRegions(imageUrl: string): Promise<{
    detections: Array<{
      box: [number, number, number, number];
      confidence: number;
      label: string;
      area: number;
    }>;
    totalImageArea: number;
    processingTime: number;
  }> {
    const startTime = Date.now();
    
    try {
      // Define comprehensive person/skin detection prompts
      const personPrompts = [
        'person', 'human', 'body', 'skin', 'face', 'hands', 'arms', 'legs',
        'torso', 'chest', 'back', 'shoulders', 'neck', 'visible flesh'
      ].join(', ');
      
      const result = await this.runGroundingDino({
        image: imageUrl,
        query: personPrompts,
        box_threshold: 0.3, // Higher threshold for better precision
        text_threshold: 0.3,
        show_visualisation: false
      });
      
      const processingTime = Date.now() - startTime;
      
      console.log('[Replicate] Raw result from Grounding DINO:', JSON.stringify(result, null, 2));
      
      // Handle case where result or detections might be undefined
      if (!result) {
        console.warn('[Replicate] Null result from Grounding DINO, using empty detections');
        return {
          detections: [],
          totalImageArea: 1.0,
          processingTime
        };
      }
      
      // Ensure detections is an array
      if (!result.detections || !Array.isArray(result.detections)) {
        console.warn('[Replicate] Invalid detections format:', typeof result.detections, result.detections);
        result.detections = [];
      }
      
      // Calculate areas and add metadata
      const enrichedDetections = (result.detections || []).map(detection => {
        if (!detection) {
          console.warn('[Replicate] Null detection:', detection);
          return null;
        }
        
        // Handle both 'box' and 'bbox' formats from different model versions
        const boxCoords = detection.box || detection.bbox;
        
        if (!boxCoords || !Array.isArray(boxCoords)) {
          console.warn('[Replicate] Invalid detection format:', detection);
          return null;
        }
        
        const [x1, y1, x2, y2] = boxCoords;
        
        // Detect coordinate system: pixel-based vs normalized
        const maxCoord = Math.max(...boxCoords);
        const isPixelBased = maxCoord > 1.0;
        
        let normalizedBox: [number, number, number, number];
        let area: number;
        
        if (isPixelBased) {
          // Convert pixel coordinates to normalized coordinates (0-1)
          // Assume standard image dimensions - we could also get this from image metadata
          const imageWidth = 1024; // Default assumption
          const imageHeight = 1024; // Default assumption
          
          normalizedBox = [
            x1 / imageWidth,
            y1 / imageHeight, 
            x2 / imageWidth,
            y2 / imageHeight
          ];
          
          const normalizedWidth = normalizedBox[2] - normalizedBox[0];
          const normalizedHeight = normalizedBox[3] - normalizedBox[1];
          area = normalizedWidth * normalizedHeight;
          
          console.log(`[Replicate] Converted pixel coords [${boxCoords.join(', ')}] to normalized [${normalizedBox.map(n => n.toFixed(3)).join(', ')}]`);
        } else {
          // Already normalized coordinates
          normalizedBox = boxCoords as [number, number, number, number];
          const width = x2 - x1;
          const height = y2 - y1;
          area = width * height;
        }
        
        return {
          box: normalizedBox, // Always return normalized coordinates
          confidence: detection.confidence,
          label: detection.label,
          area
        };
      }).filter(Boolean);
      
      // Estimate total image area (assuming normalized coordinates 0-1)
      const totalImageArea = 1.0; // Normalized area
      
      console.log(`[Replicate] Detected ${enrichedDetections.length} person/skin regions in ${processingTime}ms`);
      
      return {
        detections: enrichedDetections,
        totalImageArea,
        processingTime
      };
      
    } catch (error) {
      const processingTime = Date.now() - startTime;
      console.error(`[Replicate] Person detection failed after ${processingTime}ms:`, error);
      throw error;
    }
  }

  /**
   * Generate segmentation masks for detected regions
   */
  async generateSegmentationMasks(imageUrl: string): Promise<{
    combinedMask: string;
    individualMasks: string[];
    processingTime: number;
  }> {
    const startTime = Date.now();
    
    try {
      const result = await this.runSAM2({
        image: imageUrl,
        use_m2m: true,
        points_per_side: 32,
        pred_iou_thresh: 0.88,
        stability_score_thresh: 0.95
      });
      
      const processingTime = Date.now() - startTime;
      
      console.log(`[Replicate] Generated ${result.individual_masks.length} segmentation masks in ${processingTime}ms`);
      
      return {
        combinedMask: result.combined_mask,
        individualMasks: result.individual_masks,
        processingTime
      };
      
    } catch (error) {
      const processingTime = Date.now() - startTime;
      console.error(`[Replicate] Segmentation failed after ${processingTime}ms:`, error);
      throw error;
    }
  }
}

/**
 * Create configured Replicate service instance
 */
export function createReplicateService(apiToken?: string): ReplicateService {
  const token = apiToken || process.env.GROUNDED_SAM_API_KEY;
  
  if (!token) {
    throw new GhostPipelineError(
      'Replicate API token not found. Set GROUNDED_SAM_API_KEY environment variable.',
      'MISSING_REPLICATE_TOKEN',
      'segmentation'
    );
  }
  
  return new ReplicateService({ apiToken: token });
}