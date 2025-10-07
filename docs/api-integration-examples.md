# Enhanced Ghost Mannequin API Integration Examples

## API Endpoints

### 1. Comprehensive Garment Analysis
```typescript
// app/api/ghost/analyze-comprehensive/route.ts
import { createEnhancedGhostPipeline } from '@/lib/ghost/enhanced-pipeline';

export async function POST(request: Request) {
  try {
    const { image, analysisDepth, includeRecreation, qualityThresholds } = await request.json();
    
    const enhancedPipeline = createEnhancedGhostPipeline({
      falApiKey: process.env.FAL_AI_API_KEY!,
      geminiApiKey: process.env.GEMINI_API_KEY!,
      replicateApiKey: process.env.GROUNDED_SAM_API_KEY!,
      enableComprehensiveAnalysis: true,
      enableRecreationGeneration: includeRecreation,
      analysisDepth: analysisDepth || 'detailed',
      qualityThresholds: qualityThresholds || {
        detectionConfidence: 0.7,
        segmentationQuality: 0.8,
        analysisCompleteness: 0.75
      }
    });

    const result = await enhancedPipeline.processWithOptions(
      { flatlay: image },
      { 
        enableEnhancedAnalysis: true,
        enableRecreation: includeRecreation,
        analysisDepth,
        outputFormat: 'enhanced'
      }
    );

    return Response.json({
      status: 'completed',
      analysisResults: result.enhancedAnalysis,
      recreationProfile: result.enhancedAnalysis?.recreationProfile,
      processingTime: result.processingBreakdown?.total,
      metadata: {
        detections: result.enhancedAnalysis?.detections?.length || 0,
        segmentationQuality: result.enhancedAnalysis?.segmentation?.qualityScore,
        analysisConfidence: result.enhancedAnalysis?.comprehensiveAnalysis?.metadata?.confidence
      }
    });
    
  } catch (error) {
    console.error('Comprehensive analysis failed:', error);
    return Response.json({ 
      status: 'failed', 
      error: error.message 
    }, { status: 500 });
  }
}
```

### 2. Recreation Generation
```typescript
// app/api/ghost/recreate/route.ts
import { createEnhancedGhostPipeline } from '@/lib/ghost/enhanced-pipeline';

export async function POST(request: Request) {
  try {
    const { image, recreationOptions } = await request.json();
    
    const enhancedPipeline = createEnhancedGhostPipeline({
      falApiKey: process.env.FAL_AI_API_KEY!,
      geminiApiKey: process.env.GEMINI_API_KEY!,
      replicateApiKey: process.env.GROUNDED_SAM_API_KEY!,
      enableComprehensiveAnalysis: true,
      enableRecreationGeneration: true,
      analysisDepth: 'comprehensive'
    });

    const result = await enhancedPipeline.processWithOptions(
      { flatlay: image },
      { 
        enableEnhancedAnalysis: true,
        enableRecreation: true,
        analysisDepth: 'comprehensive',
        outputFormat: 'recreation-only'
      }
    );

    return Response.json({
      status: 'completed',
      recreationResults: {
        generatedImages: result.recreationOutput?.generatedImages || [],
        prompts: result.recreationOutput?.prompts || [],
        qualityMetrics: result.recreationOutput?.qualityMetrics,
        recreationProfile: result.enhancedAnalysis?.recreationProfile
      },
      processingTime: result.processingBreakdown?.recreation,
      metadata: {
        complexity: result.enhancedAnalysis?.recreationProfile?.metadata?.recreationComplexity,
        estimatedAccuracy: result.enhancedAnalysis?.recreationProfile?.metadata?.estimatedAccuracy
      }
    });
    
  } catch (error) {
    console.error('Recreation generation failed:', error);
    return Response.json({ 
      status: 'failed', 
      error: error.message 
    }, { status: 500 });
  }
}
```

### 3. Enhanced Pipeline (All Features)
```typescript
// app/api/ghost/enhanced/route.ts
import { createEnhancedGhostPipeline } from '@/lib/ghost/enhanced-pipeline';

export async function POST(request: Request) {
  try {
    const { image, options = {} } = await request.json();
    
    const enhancedPipeline = createEnhancedGhostPipeline({
      falApiKey: process.env.FAL_AI_API_KEY!,
      geminiApiKey: process.env.GEMINI_API_KEY!,
      replicateApiKey: process.env.GROUNDED_SAM_API_KEY!,
      enableComprehensiveAnalysis: options.enableEnhancedAnalysis ?? true,
      enableRecreationGeneration: options.enableRecreation ?? true,
      analysisDepth: options.analysisDepth || 'detailed',
      enableParallelProcessing: true,
      maxConcurrentAnalysis: 3
    });

    const result = await enhancedPipeline.processWithOptions(
      { flatlay: image },
      options
    );

    return Response.json({
      status: 'completed',
      
      // Traditional ghost mannequin results
      ghostMannequin: {
        masks: result.masks,
        qualityMetrics: result.qualityMetrics,
        analysis: result.analysis
      },
      
      // Enhanced analysis results
      enhancedAnalysis: result.enhancedAnalysis ? {
        detections: result.enhancedAnalysis.detections,
        segmentation: {
          quality: result.enhancedAnalysis.segmentation?.qualityScore,
          components: Object.keys(result.enhancedAnalysis.segmentation?.componentMasks || {})
        },
        comprehensiveAnalysis: {
          structure: result.enhancedAnalysis.comprehensiveAnalysis?.structure,
          fabric: result.enhancedAnalysis.comprehensiveAnalysis?.fabric,
          design: result.enhancedAnalysis.comprehensiveAnalysis?.design,
          construction: result.enhancedAnalysis.comprehensiveAnalysis?.construction,
          confidence: result.enhancedAnalysis.comprehensiveAnalysis?.metadata?.confidence
        },
        recreationProfile: result.enhancedAnalysis.recreationProfile
      } : null,
      
      // Recreation results
      recreation: result.recreationOutput ? {
        images: result.recreationOutput.generatedImages,
        prompts: result.recreationOutput.prompts,
        quality: result.recreationOutput.qualityMetrics
      } : null,
      
      // Performance metrics
      performance: {
        breakdown: result.processingBreakdown,
        totalTime: result.processingBreakdown?.total,
        efficiency: {
          detectionTime: result.processingBreakdown?.detection,
          analysisTime: result.processingBreakdown?.analysis,
          recreationTime: result.processingBreakdown?.recreation
        }
      }
    });
    
  } catch (error) {
    console.error('Enhanced pipeline failed:', error);
    return Response.json({ 
      status: 'failed', 
      error: error.message 
    }, { status: 500 });
  }
}
```

## Client Usage Examples

### 1. React Component for Comprehensive Analysis
```typescript
// components/GarmentAnalyzer.tsx
import { useState } from 'react';

interface AnalysisResult {
  status: string;
  analysisResults: any;
  recreationProfile: any;
  processingTime: number;
  metadata: any;
}

export function GarmentAnalyzer() {
  const [image, setImage] = useState<string>('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);

  const analyzeGarment = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/ghost/analyze-comprehensive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image,
          analysisDepth: 'comprehensive',
          includeRecreation: true,
          qualityThresholds: {
            detectionConfidence: 0.8,
            segmentationQuality: 0.85,
            analysisCompleteness: 0.8
          }
        })
      });
      
      const result = await response.json();
      setAnalysis(result);
    } catch (error) {
      console.error('Analysis failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="garment-analyzer">
      <div className="upload-section">
        <input 
          type="file" 
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (e) => setImage(e.target?.result as string);
              reader.readAsDataURL(file);
            }
          }}
        />
        <button onClick={analyzeGarment} disabled={!image || loading}>
          {loading ? 'Analyzing...' : 'Analyze Garment'}
        </button>
      </div>

      {analysis && (
        <div className="analysis-results">
          <h3>Analysis Results</h3>
          
          <div className="metadata">
            <p>Detections: {analysis.metadata.detections}</p>
            <p>Segmentation Quality: {(analysis.metadata.segmentationQuality * 100).toFixed(1)}%</p>
            <p>Analysis Confidence: {(analysis.metadata.analysisConfidence * 100).toFixed(1)}%</p>
            <p>Processing Time: {analysis.processingTime}ms</p>
          </div>

          {analysis.analysisResults?.comprehensiveAnalysis && (
            <div className="detailed-analysis">
              <h4>Garment Details</h4>
              <div className="structure">
                <h5>Structure</h5>
                <p>Type: {analysis.analysisResults.comprehensiveAnalysis.structure.construction}</p>
                <p>Silhouette: {analysis.analysisResults.comprehensiveAnalysis.structure.silhouette}</p>
                <p>Fit: {analysis.analysisResults.comprehensiveAnalysis.structure.fit}</p>
              </div>
              
              <div className="fabric">
                <h5>Fabric</h5>
                <p>Type: {analysis.analysisResults.comprehensiveAnalysis.fabric.primaryFabric.type}</p>
                <p>Weave: {analysis.analysisResults.comprehensiveAnalysis.fabric.primaryFabric.weave}</p>
                <p>Color: {analysis.analysisResults.comprehensiveAnalysis.fabric.colorAnalysis.primary}</p>
              </div>
              
              <div className="design">
                <h5>Design Features</h5>
                <ul>
                  {analysis.analysisResults.comprehensiveAnalysis.design.features.map((feature, i) => (
                    <li key={i}>{feature}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {analysis.recreationProfile && (
            <div className="recreation-profile">
              <h4>Recreation Profile</h4>
              <p>Complexity: {analysis.recreationProfile.metadata.recreationComplexity}</p>
              <p>Estimated Accuracy: {(analysis.recreationProfile.metadata.estimatedAccuracy * 100).toFixed(1)}%</p>
              <div className="prompt">
                <h5>Recreation Prompt</h5>
                <pre>{analysis.recreationProfile.recreation.geminiPrompt}</pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
```

### 2. Recreation Component
```typescript
// components/GarmentRecreator.tsx
import { useState } from 'react';

export function GarmentRecreator() {
  const [image, setImage] = useState<string>('');
  const [recreations, setRecreations] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const recreateGarment = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/ghost/recreate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image,
          recreationOptions: {
            styleVariations: ['original', 'artistic', 'technical'],
            colorAdjustments: true,
            qualityLevel: 'high'
          }
        })
      });
      
      const result = await response.json();
      setRecreations(result);
    } catch (error) {
      console.error('Recreation failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="garment-recreator">
      <div className="upload-section">
        <input 
          type="file" 
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (e) => setImage(e.target?.result as string);
              reader.readAsDataURL(file);
            }
          }}
        />
        <button onClick={recreateGarment} disabled={!image || loading}>
          {loading ? 'Recreating...' : 'Recreate Garment'}
        </button>
      </div>

      {recreations && (
        <div className="recreation-results">
          <h3>Recreation Results</h3>
          
          <div className="metadata">
            <p>Complexity: {recreations.metadata.complexity}</p>
            <p>Estimated Accuracy: {(recreations.metadata.estimatedAccuracy * 100).toFixed(1)}%</p>
            <p>Processing Time: {recreations.processingTime}ms</p>
          </div>

          <div className="generated-images">
            <h4>Generated Images</h4>
            <div className="image-grid">
              {recreations.recreationResults.generatedImages.map((imageUrl, i) => (
                <div key={i} className="generated-image">
                  <img src={imageUrl} alt={`Recreation ${i + 1}`} />
                  <p>Variation {i + 1}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="prompts">
            <h4>Generation Prompts</h4>
            {recreations.recreationResults.prompts.map((prompt, i) => (
              <div key={i} className="prompt">
                <h5>Prompt {i + 1}</h5>
                <pre>{prompt}</pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

## Integration Workflow

### Step 1: Basic Integration
1. Import enhanced pipeline into existing ghost route
2. Add feature flags for enhanced analysis
3. Maintain backward compatibility

### Step 2: Enhanced Features
1. Deploy comprehensive analysis endpoint
2. Add recreation generation capability
3. Implement quality gates and fallbacks

### Step 3: Full Integration
1. Replace traditional pipeline with enhanced version
2. Add configuration options for different use cases
3. Implement caching and performance optimizations

### Configuration Options
```typescript
// config/enhanced-pipeline.ts
export const ENHANCED_PIPELINE_CONFIG = {
  development: {
    enableComprehensiveAnalysis: true,
    enableRecreationGeneration: false, // Disable for faster dev cycles
    analysisDepth: 'basic',
    qualityThresholds: {
      detectionConfidence: 0.6,
      segmentationQuality: 0.7,
      analysisCompleteness: 0.6
    }
  },
  
  production: {
    enableComprehensiveAnalysis: true,
    enableRecreationGeneration: true,
    analysisDepth: 'detailed',
    qualityThresholds: {
      detectionConfidence: 0.8,
      segmentationQuality: 0.85,
      analysisCompleteness: 0.8
    },
    enableCaching: true,
    enableParallelProcessing: true
  }
};
```

This integration design provides a comprehensive framework for analyzing garments in detail and recreating them with high fidelity using your existing pipeline enhanced with Grounding DINO, SAM2, and Gemini Flash Image capabilities.