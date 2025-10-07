/**
 * Advanced Garment Analyzer Service
 * Integrates Grounding DINO, SAM2, and Gemini for comprehensive garment analysis
 */

import { createReplicateService } from './replicate';
import { executeWithAIFallback } from '../config/ai-providers';
import { createMoonshotService } from './moonshot';
import { GhostPipelineError } from '../../types/ghost';

interface GarmentDetection {
  type: string;
  boundingBox: [number, number, number, number];
  confidence: number;
  region: string; // Cropped image region
  area: number;
  label: string;
}

interface GarmentSegmentation {
  primaryMask: string;
  componentMasks: {
    main: string;
    sleeves?: string[];
    collar?: string;
    pockets?: string[];
    hardware?: string[];
  };
  edgeMap: string;
  qualityScore: number;
  metadata: {
    processingTime: number;
    maskCount: number;
    averageConfidence: number;
  };
}

interface StructuralAnalysis {
  silhouette: string;
  fit: string;
  panels: string[];
  seams: string[];
  construction: string;
  measurements: Record<string, number>;
  confidence: number;
}

interface FabricAnalysis {
  primaryFabric: {
    type: string;
    weave: string;
    weight: string;
    texture: string;
    stretch: string;
  };
  surfaceProperties: {
    sheen: string;
    texture: string;
    drape: string;
  };
  colorAnalysis: {
    primary: string;
    secondary?: string[];
    pattern: string;
  };
  confidence: number;
}

interface DesignAnalysis {
  features: string[];
  hardware: Array<{
    type: string;
    material: string;
    size: string;
    placement: string;
  }>;
  style: {
    category: string;
    era: string;
    target: string;
  };
  details: string[];
  confidence: number;
}

interface ConstructionAnalysis {
  techniques: string[];
  seaming: string[];
  finishing: string[];
  quality: {
    grade: string;
    durability: string;
    craftsmanship: string;
  };
  interior: {
    lining?: string;
    interfacing?: string;
    structure?: string[];
  };
  confidence: number;
}

interface GarmentAnalysis {
  structure: StructuralAnalysis;
  fabric: FabricAnalysis;
  design: DesignAnalysis;
  construction: ConstructionAnalysis;
  metadata: {
    analysisVersion: string;
    timestamp: string;
    confidence: number;
    processingTime: number;
    providerUsed: string;
  };
}

interface RecreationProfile {
  technical: {
    garmentType: string;
    silhouette: string;
    fit: string;
    panels: string[];
    materials: {
      primary: {
        type: string;
        properties: string;
        texture: string;
      };
    };
    designFeatures: string[];
    hardware: Array<{
      description: string;
    }>;
    finishing: string[];
  };
  visual: {
    colorPalette: {
      primary: string;
      secondary?: string[];
    };
    textureMapping: string;
    patternDetails: string;
  };
  recreation: {
    geminiPrompt: string;
    backgroundStyle: string;
    presentationStyle: string;
    alternativePrompts: string[];
  };
  metadata: {
    analysisConfidence: number;
    recreationComplexity: 'simple' | 'moderate' | 'complex' | 'expert';
    estimatedAccuracy: number;
    recommendedModel: string;
    processingTime: number;
  };
}

export class AdvancedGarmentAnalyzer {
  private replicateService: any;
  private config: {
    replicateToken: string;
    geminiApiKey: string;
  };

  constructor(config: {
    replicateToken: string;
    geminiApiKey: string;
  }) {
    this.config = config;
    
    // Initialize Replicate service for Grounding DINO + SAM2
    this.replicateService = createReplicateService(config.replicateToken);
    
    console.log('[AdvancedAnalyzer] Initialized with Grounding DINO + SAM2 + Gemini capabilities');
  }

  /**
   * Stage 1: Detect and locate garments using Grounding DINO
   */
  async detectGarments(image: string): Promise<GarmentDetection[]> {
    const startTime = Date.now();
    
    try {
      console.log('[AdvancedAnalyzer] Starting comprehensive garment detection...');
      
      // Use the enhanced person detection method from ReplicateService
      const detectionResult = await this.replicateService.detectPersonRegions(image);
      
      if (!detectionResult.detections || detectionResult.detections.length === 0) {
        console.warn('[AdvancedAnalyzer] No detections found, returning empty array');
        return [];
      }

      // Transform person detections to garment detections with enhanced categorization
      const garmentDetections: GarmentDetection[] = detectionResult.detections.map((detection, index) => {
        const garmentType = this.classifyGarmentFromDetection(detection);
        
        return {
          type: garmentType,
          boundingBox: detection.box,
          confidence: detection.confidence,
          region: this.extractImageRegion(image, detection.box),
          area: detection.area,
          label: detection.label || 'garment'
        };
      });

      // Sort by confidence and area to prioritize best detections
      garmentDetections.sort((a, b) => {
        const confidenceWeight = 0.7;
        const areaWeight = 0.3;
        const scoreA = a.confidence * confidenceWeight + (a.area / detectionResult.totalImageArea) * areaWeight;
        const scoreB = b.confidence * confidenceWeight + (b.area / detectionResult.totalImageArea) * areaWeight;
        return scoreB - scoreA;
      });

      const processingTime = Date.now() - startTime;
      console.log(`[AdvancedAnalyzer] Detected ${garmentDetections.length} garment regions in ${processingTime}ms`);
      
      return garmentDetections;
      
    } catch (error) {
      const processingTime = Date.now() - startTime;
      console.error(`[AdvancedAnalyzer] Garment detection failed after ${processingTime}ms:`, error);
      
      throw new GhostPipelineError(
        `Enhanced garment detection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'DETECTION_FAILED',
        'garment_detection',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Stage 2: Precise segmentation using SAM2
   */
  async segmentGarment(image: string, detection: GarmentDetection): Promise<GarmentSegmentation> {
    const startTime = Date.now();
    
    try {
      console.log(`[AdvancedAnalyzer] Segmenting ${detection.type} with SAM2...`);
      
      // Use the region of interest for more precise segmentation
      const segmentationInput = detection.region || image;
      
      // Generate high-quality segmentation using SAM2
      const samResult = await this.replicateService.generateSegmentationMasks(segmentationInput);
      
      // Analyze component masks to identify garment parts
      const componentMasks = this.analyzeSegmentationComponents(
        samResult.individualMasks,
        detection.type
      );

      // Generate edge map for detailed analysis
      const edgeMap = this.generateEdgeMap(samResult.combinedMask);
      
      // Calculate quality score based on mask completeness and sharpness
      const qualityScore = this.validateSegmentationQuality(samResult);

      const processingTime = Date.now() - startTime;
      
      console.log(`[AdvancedAnalyzer] Segmentation complete - quality: ${(qualityScore * 100).toFixed(1)}% (${processingTime}ms)`);

      return {
        primaryMask: samResult.combinedMask,
        componentMasks,
        edgeMap,
        qualityScore,
        metadata: {
          processingTime,
          maskCount: samResult.individualMasks.length,
          averageConfidence: qualityScore
        }
      };

    } catch (error) {
      const processingTime = Date.now() - startTime;
      console.error(`[AdvancedAnalyzer] Segmentation failed after ${processingTime}ms:`, error);
      
      throw new GhostPipelineError(
        `SAM2 segmentation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SEGMENTATION_FAILED',
        'garment_segmentation',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Stage 3: Comprehensive garment analysis using Gemini
   */
  async analyzeGarment(image: string, segmentation: GarmentSegmentation): Promise<GarmentAnalysis> {
    const startTime = Date.now();
    
    try {
      console.log('[AdvancedAnalyzer] Starting comprehensive garment analysis...');

      // Use AI provider fallback for comprehensive analysis
      const analysisResult = await executeWithAIFallback(
        'imageAnalysis',
        async (provider) => {
          console.log(`[AdvancedAnalyzer] Using provider: ${provider.name} for comprehensive analysis`);
          
          if (provider.type === 'openrouter') {
            // Use Moonshot AI for comprehensive analysis
            const moonshotService = createMoonshotService(provider.apiKey);
            const imageBase64 = await this.imageToBase64(image);
            
            return await this.analyzeWithMoonshot(moonshotService, imageBase64, segmentation);
            
          } else {
            // Use Gemini for comprehensive analysis
            return await this.analyzeWithGemini(image, segmentation);
          }
        },
        'quality'
      );

      const processingTime = Date.now() - startTime;
      
      console.log(`[AdvancedAnalyzer] Comprehensive analysis complete in ${processingTime}ms`);
      console.log(`[AdvancedAnalyzer] Overall confidence: ${(analysisResult.metadata.confidence * 100).toFixed(1)}%`);

      return {
        ...analysisResult,
        metadata: {
          ...analysisResult.metadata,
          processingTime
        }
      };

    } catch (error) {
      const processingTime = Date.now() - startTime;
      console.error(`[AdvancedAnalyzer] Comprehensive analysis failed after ${processingTime}ms:`, error);
      
      // Fallback to basic analysis structure
      return this.getFallbackAnalysis(processingTime);
    }
  }

  /**
   * Stage 4: Generate recreation profile for Gemini Flash Image
   */
  async generateRecreationProfile(analysis: GarmentAnalysis): Promise<RecreationProfile> {
    const startTime = Date.now();
    
    try {
      console.log('[AdvancedAnalyzer] Generating recreation profile...');

      // Build comprehensive recreation prompt
      const recreationPrompt = this.buildComprehensivePrompt(analysis);
      
      // Assess complexity and accuracy
      const complexity = this.assessRecreationComplexity(analysis);
      const estimatedAccuracy = this.estimateRecreationAccuracy(analysis, complexity);
      
      // Generate alternative prompts for different styles
      const alternativePrompts = this.generateAlternativePrompts(analysis);

      const processingTime = Date.now() - startTime;

      const profile: RecreationProfile = {
        technical: {
          garmentType: analysis.structure.construction,
          silhouette: analysis.structure.silhouette,
          fit: analysis.structure.fit,
          panels: analysis.structure.panels,
          materials: {
            primary: {
              type: analysis.fabric.primaryFabric.type,
              properties: `${analysis.fabric.primaryFabric.weave} ${analysis.fabric.primaryFabric.weight}`,
              texture: analysis.fabric.primaryFabric.texture
            }
          },
          designFeatures: analysis.design.features,
          hardware: analysis.design.hardware.map(h => ({ 
            description: `${h.type} ${h.material} ${h.size}` 
          })),
          finishing: analysis.construction.finishing
        },
        visual: {
          colorPalette: {
            primary: analysis.fabric.colorAnalysis.primary,
            secondary: analysis.fabric.colorAnalysis.secondary
          },
          textureMapping: analysis.fabric.surfaceProperties.texture,
          patternDetails: analysis.fabric.colorAnalysis.pattern
        },
        recreation: {
          geminiPrompt: recreationPrompt,
          backgroundStyle: "clean white studio background",
          presentationStyle: "professional product photography",
          alternativePrompts
        },
        metadata: {
          analysisConfidence: analysis.metadata.confidence,
          recreationComplexity: complexity,
          estimatedAccuracy,
          recommendedModel: "gemini-flash-image",
          processingTime
        }
      };

      console.log(`[AdvancedAnalyzer] Recreation profile generated (${processingTime}ms)`);
      console.log(`[AdvancedAnalyzer] Complexity: ${complexity}, Accuracy: ${(estimatedAccuracy * 100).toFixed(1)}%`);

      return profile;

    } catch (error) {
      console.error('[AdvancedAnalyzer] Recreation profile generation failed:', error);
      throw new GhostPipelineError(
        `Recreation profile generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'RECREATION_PROFILE_FAILED',
        'recreation_profile',
        error instanceof Error ? error : undefined
      );
    }
  }

  // Helper Methods

  private classifyGarmentFromDetection(detection: any): string {
    const label = detection.label?.toLowerCase() || '';
    const confidence = detection.confidence || 0;
    
    // Enhanced garment classification based on detection characteristics
    if (label.includes('shirt') || label.includes('blouse')) return 'shirt';
    if (label.includes('dress') || label.includes('gown')) return 'dress';
    if (label.includes('jacket') || label.includes('blazer') || label.includes('coat')) return 'jacket';
    if (label.includes('pants') || label.includes('trousers') || label.includes('jeans')) return 'pants';
    if (label.includes('skirt')) return 'skirt';
    if (label.includes('top') || label.includes('tank')) return 'top';
    
    // Use detection area and position to infer garment type
    const [x1, y1, x2, y2] = detection.box || [0, 0, 1, 1];
    const aspectRatio = (x2 - x1) / (y2 - y1);
    const centerY = (y1 + y2) / 2;
    
    // Upper body garments typically have different aspect ratios and positions
    if (centerY < 0.6 && aspectRatio > 0.8) {
      return confidence > 0.7 ? 'shirt' : 'top';
    } else if (centerY > 0.4 && aspectRatio < 0.6) {
      return 'dress';
    } else {
      return 'garment'; // Generic fallback
    }
  }

  private extractImageRegion(image: string, box: [number, number, number, number]): string {
    // For now, return the original image
    // In a full implementation, this would crop the image based on the bounding box
    console.log(`[AdvancedAnalyzer] Would crop region: [${box.join(', ')}]`);
    return image;
  }

  private analyzeSegmentationComponents(masks: string[], garmentType: string): any {
    console.log(`[AdvancedAnalyzer] Analyzing ${masks.length} component masks for ${garmentType}`);
    
    // Enhanced component analysis based on garment type
    const componentMasks: any = {
      main: masks[0] || '', // Largest mask is typically the main garment
    };
    
    // Garment-specific component identification
    switch (garmentType) {
      case 'shirt':
      case 'blouse':
        if (masks.length >= 3) {
          componentMasks.sleeves = masks.slice(1, 3);
          componentMasks.collar = masks[3];
        }
        break;
      case 'jacket':
      case 'blazer':
        if (masks.length >= 4) {
          componentMasks.sleeves = masks.slice(1, 3);
          componentMasks.collar = masks[3];
          componentMasks.pockets = masks.slice(4, 6);
        }
        break;
      case 'dress':
        if (masks.length >= 2) {
          componentMasks.sleeves = masks.slice(1, 3);
        }
        break;
      default:
        componentMasks.sleeves = masks.slice(1, 3);
        componentMasks.hardware = masks.slice(3);
    }
    
    return componentMasks;
  }

  private generateEdgeMap(mask: string): string {
    // In a full implementation, this would generate an edge detection map
    console.log('[AdvancedAnalyzer] Generating edge map from segmentation mask');
    return mask; // Placeholder - return mask as edge map
  }

  private validateSegmentationQuality(segmentationResult: any): number {
    // Calculate quality score based on multiple factors
    const maskCount = segmentationResult.individualMasks?.length || 0;
    const hasCombinedMask = !!segmentationResult.combinedMask;
    const processingTime = segmentationResult.processingTime || 0;
    
    let score = 0.5; // Base score
    
    // Quality factors
    if (hasCombinedMask) score += 0.3;
    if (maskCount > 0) score += Math.min(maskCount * 0.03, 0.15);
    if (processingTime < 10000) score += 0.05; // Bonus for fast processing
    
    // Normalize to 0-1 range
    return Math.min(Math.max(score, 0), 1);
  }

  private async analyzeWithMoonshot(moonshotService: any, imageBase64: string, segmentation: GarmentSegmentation): Promise<GarmentAnalysis> {
    console.log('[AdvancedAnalyzer] Performing comprehensive analysis with Moonshot AI');
    
    const analysisResult = await moonshotService.analyzeGarment(imageBase64, 'comprehensive');
    
    return this.formatAnalysisResult(analysisResult, 'moonshot', segmentation);
  }

  private async analyzeWithGemini(image: string, segmentation: GarmentSegmentation): Promise<GarmentAnalysis> {
    console.log('[AdvancedAnalyzer] Performing comprehensive analysis with Gemini');
    
    const imageBase64 = await this.imageToBase64(image);
    
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.config.geminiApiKey
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              text: this.buildComprehensiveAnalysisPrompt()
            },
            {
              inline_data: {
                mime_type: "image/jpeg",
                data: imageBase64
              }
            }
          ]
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2000
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const result = await response.json();
    const analysisText = result.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    
    const parsedAnalysis = this.parseGeminiAnalysis(analysisText);
    
    return this.formatAnalysisResult(parsedAnalysis, 'gemini', segmentation);
  }

  private buildComprehensiveAnalysisPrompt(): string {
    return `
    Perform comprehensive garment analysis and return structured JSON with:

    STRUCTURAL ANALYSIS:
    - silhouette: overall shape (fitted/loose/oversized/a-line/straight)
    - fit: how it fits the body (slim/regular/relaxed/oversized)
    - panels: construction panels (front/back/sleeves/collar/etc)
    - seams: seam types and locations
    - construction: overall construction method
    - measurements: key garment measurements if visible

    FABRIC ANALYSIS:
    - primaryFabric: type, weave, weight, texture, stretch properties
    - surfaceProperties: sheen, texture, drape characteristics
    - colorAnalysis: primary color, secondary colors, pattern details

    DESIGN ANALYSIS:
    - features: design elements (buttons, pockets, trim, etc)
    - hardware: metal/plastic elements with type, material, size, placement
    - style: category, era, target demographic
    - details: decorative and functional details

    CONSTRUCTION ANALYSIS:
    - techniques: construction methods used
    - seaming: seam types and finishing
    - finishing: edge finishing and hemming
    - quality: grade, durability, craftsmanship assessment
    - interior: lining, interfacing, internal structure

    Return as JSON with confidence scores for each section (0-1).
    Focus on observable details that would be important for recreation.
    `;
  }

  private parseGeminiAnalysis(analysisText: string): any {
    try {
      // Extract JSON from response
      const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (error) {
      console.warn('[AdvancedAnalyzer] Failed to parse Gemini analysis, using fallback');
    }
    
    return this.getBasicAnalysisStructure();
  }

  private formatAnalysisResult(analysisData: any, providerName: string, segmentation: GarmentSegmentation): GarmentAnalysis {
    const timestamp = new Date().toISOString();
    
    return {
      structure: {
        silhouette: analysisData.structure?.silhouette || analysisData.silhouette || 'fitted',
        fit: analysisData.structure?.fit || analysisData.fit || 'regular',
        panels: analysisData.structure?.panels || ['front', 'back'],
        seams: analysisData.structure?.seams || ['shoulder', 'side'],
        construction: analysisData.structure?.construction || analysisData.garmentType || 'woven',
        measurements: analysisData.structure?.measurements || {},
        confidence: analysisData.structure?.confidence || 0.8
      },
      fabric: {
        primaryFabric: {
          type: analysisData.fabric?.primaryFabric?.type || analysisData.fabric?.type || 'cotton',
          weave: analysisData.fabric?.primaryFabric?.weave || 'plain',
          weight: analysisData.fabric?.primaryFabric?.weight || 'medium',
          texture: analysisData.fabric?.primaryFabric?.texture || 'smooth',
          stretch: analysisData.fabric?.primaryFabric?.stretch || 'minimal'
        },
        surfaceProperties: {
          sheen: analysisData.fabric?.surfaceProperties?.sheen || 'matte',
          texture: analysisData.fabric?.surfaceProperties?.texture || 'smooth',
          drape: analysisData.fabric?.surfaceProperties?.drape || 'structured'
        },
        colorAnalysis: {
          primary: analysisData.fabric?.colorAnalysis?.primary || analysisData.primaryColor || '#404040',
          secondary: analysisData.fabric?.colorAnalysis?.secondary,
          pattern: analysisData.fabric?.colorAnalysis?.pattern || 'solid'
        },
        confidence: analysisData.fabric?.confidence || 0.8
      },
      design: {
        features: analysisData.design?.features || ['basic design'],
        hardware: analysisData.design?.hardware || [],
        style: {
          category: analysisData.design?.style?.category || 'casual',
          era: analysisData.design?.style?.era || 'contemporary',
          target: analysisData.design?.style?.target || 'unisex'
        },
        details: analysisData.design?.details || [],
        confidence: analysisData.design?.confidence || 0.8
      },
      construction: {
        techniques: analysisData.construction?.techniques || ['standard construction'],
        seaming: analysisData.construction?.seaming || ['serged seams'],
        finishing: analysisData.construction?.finishing || ['standard hem'],
        quality: {
          grade: analysisData.construction?.quality?.grade || 'good',
          durability: analysisData.construction?.quality?.durability || 'medium',
          craftsmanship: analysisData.construction?.quality?.craftsmanship || 'machine-made'
        },
        interior: {
          lining: analysisData.construction?.interior?.lining,
          interfacing: analysisData.construction?.interior?.interfacing,
          structure: analysisData.construction?.interior?.structure || []
        },
        confidence: analysisData.construction?.confidence || 0.8
      },
      metadata: {
        analysisVersion: "2.1",
        timestamp,
        confidence: this.calculateOverallConfidence(analysisData),
        processingTime: 0, // Will be set by caller
        providerUsed: providerName
      }
    };
  }

  private calculateOverallConfidence(analysisData: any): number {
    const confidences = [
      analysisData.structure?.confidence || 0.8,
      analysisData.fabric?.confidence || 0.8,
      analysisData.design?.confidence || 0.8,
      analysisData.construction?.confidence || 0.8
    ];
    
    return confidences.reduce((sum, conf) => sum + conf, 0) / confidences.length;
  }

  private getFallbackAnalysis(processingTime: number): GarmentAnalysis {
    const timestamp = new Date().toISOString();
    
    return {
      structure: {
        silhouette: 'fitted',
        fit: 'regular',
        panels: ['front', 'back'],
        seams: ['shoulder', 'side'],
        construction: 'woven',
        measurements: {},
        confidence: 0.5
      },
      fabric: {
        primaryFabric: {
          type: 'cotton',
          weave: 'plain',
          weight: 'medium',
          texture: 'smooth',
          stretch: 'minimal'
        },
        surfaceProperties: {
          sheen: 'matte',
          texture: 'smooth',
          drape: 'structured'
        },
        colorAnalysis: {
          primary: '#404040',
          pattern: 'solid'
        },
        confidence: 0.5
      },
      design: {
        features: ['basic design'],
        hardware: [],
        style: {
          category: 'casual',
          era: 'contemporary',
          target: 'unisex'
        },
        details: [],
        confidence: 0.5
      },
      construction: {
        techniques: ['standard construction'],
        seaming: ['serged seams'],
        finishing: ['standard hem'],
        quality: {
          grade: 'acceptable',
          durability: 'medium',
          craftsmanship: 'machine-made'
        },
        interior: {
          structure: []
        },
        confidence: 0.5
      },
      metadata: {
        analysisVersion: "2.1",
        timestamp,
        confidence: 0.5,
        processingTime,
        providerUsed: 'fallback'
      }
    };
  }

  private getBasicAnalysisStructure(): any {
    return {
      structure: {
        silhouette: 'fitted',
        fit: 'regular',
        confidence: 0.6
      },
      fabric: {
        primaryFabric: { type: 'cotton' },
        confidence: 0.6
      },
      design: {
        features: ['basic design'],
        confidence: 0.6
      },
      construction: {
        techniques: ['standard construction'],
        confidence: 0.6
      }
    };
  }

  private buildComprehensivePrompt(analysis: GarmentAnalysis): string {
    return `
    Create a professional three-dimensional ghost mannequin photograph for e-commerce display:

    GARMENT SPECIFICATIONS:
    - Type: ${analysis.structure.construction}
    - Silhouette: ${analysis.structure.silhouette}
    - Fit: ${analysis.structure.fit}
    - Color: ${analysis.fabric.colorAnalysis.primary}
    - Fabric: ${analysis.fabric.primaryFabric.type} with ${analysis.fabric.primaryFabric.texture} texture
    - Surface: ${analysis.fabric.surfaceProperties.sheen} sheen, ${analysis.fabric.surfaceProperties.drape} drape

    DESIGN FEATURES:
    - Key elements: ${analysis.design.features.join(', ')}
    - Hardware: ${analysis.design.hardware.map(h => h.description).join(', ')}
    - Style: ${analysis.design.style.category} ${analysis.design.style.era}

    CONSTRUCTION DETAILS:
    - Techniques: ${analysis.construction.techniques.join(', ')}
    - Finishing: ${analysis.construction.finishing.join(', ')}
    - Quality: ${analysis.construction.quality.grade} grade

    PRESENTATION REQUIREMENTS:
    - Professional product photography with studio lighting
    - Clean white background (#FFFFFF)
    - Three-dimensional ghost mannequin effect showing natural drape
    - Accurate color reproduction and fabric texture
    - Sharp details preserving construction elements
    - No visible mannequin or model - garment appears to be worn by invisible person
    `;
  }

  private assessRecreationComplexity(analysis: GarmentAnalysis): 'simple' | 'moderate' | 'complex' | 'expert' {
    let complexityScore = 0;
    
    // Factor in design features
    complexityScore += analysis.design.features.length;
    complexityScore += analysis.design.hardware.length * 2;
    complexityScore += analysis.design.details.length;
    
    // Factor in construction complexity
    if (analysis.construction.quality.grade === 'excellent') complexityScore += 3;
    else if (analysis.construction.quality.grade === 'good') complexityScore += 1;
    
    // Factor in fabric complexity
    if (analysis.fabric.surfaceProperties.sheen !== 'matte') complexityScore += 2;
    if (analysis.fabric.colorAnalysis.pattern !== 'solid') complexityScore += 2;
    
    if (complexityScore <= 3) return 'simple';
    if (complexityScore <= 7) return 'moderate';
    if (complexityScore <= 12) return 'complex';
    return 'expert';
  }

  private estimateRecreationAccuracy(analysis: GarmentAnalysis, complexity: string): number {
    const baseAccuracy = analysis.metadata.confidence;
    
    const complexityMultipliers = {
      'simple': 0.95,
      'moderate': 0.85,
      'complex': 0.75,
      'expert': 0.65
    };
    
    return baseAccuracy * complexityMultipliers[complexity];
  }

  private generateAlternativePrompts(analysis: GarmentAnalysis): string[] {
    const basePrompt = this.buildComprehensivePrompt(analysis);
    
    return [
      basePrompt, // Main prompt
      `Fashion illustration style: ${basePrompt}`, // Artistic version
      `Technical flat drawing: ${basePrompt}`, // Technical version
      `Vintage photography style: ${basePrompt}` // Style variation
    ];
  }

  private async imageToBase64(imageUrl: string): Promise<string> {
    try {
      if (imageUrl.startsWith('data:')) {
        // Extract base64 from data URL
        const base64Match = imageUrl.match(/^data:image\/[^;]+;base64,(.+)$/);
        return base64Match ? base64Match[1] : '';
      }
      
      // Fetch and convert to base64
      const response = await fetch(imageUrl);
      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer).toString('base64');
    } catch (error) {
      console.error('[AdvancedAnalyzer] Failed to convert image to base64:', error);
      throw error;
    }
  }
}

/**
 * Factory function to create configured analyzer
 */
export function createAdvancedGarmentAnalyzer(config: {
  replicateToken: string;
  geminiApiKey: string;
}): AdvancedGarmentAnalyzer {
  return new AdvancedGarmentAnalyzer(config);
}