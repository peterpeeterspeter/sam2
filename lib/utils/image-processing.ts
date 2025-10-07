/**
 * Real Image Processing Infrastructure
 * 
 * Replaces all mock ImageData implementations with real Sharp/Canvas processing
 * Provides comprehensive pixel manipulation, color analysis, and geometric operations
 */

import sharp from 'sharp';
import { createCanvas, loadImage, Canvas, CanvasRenderingContext2D, ImageData } from 'canvas';
import { GhostPipelineError } from '../../types/ghost';

export interface RealImageData {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  channels: number;
  colorSpace: string;
}

export interface ColorAnalysis {
  deltaE: number; // ΔE color difference
  averageColor: [number, number, number]; // RGB average
  dominantColors: Array<{ color: [number, number, number]; percentage: number }>;
  colorSpace: 'srgb' | 'lab' | 'rgb';
  brightness: number; // 0-1
  contrast: number; // 0-1
}

export interface EdgeAnalysisResult {
  edgePixels: Array<{ x: number; y: number; strength: number; orientation?: number }>;
  averageRoughness: number; // 0-1 scale
  edgeIntensity: number; // 0-1 scale
  smoothnessScore: number; // 0-1 scale (higher = smoother)
  edgeContinuity?: number; // 0-1 scale (higher = more continuous edges)
  orientationMetrics?: {
    dominantOrientation: number; // degrees 0-360
    orientationVariance: number; // 0-1 scale
    directionality: number; // 0-1 scale (higher = more directional)
  };
  morphologyMetrics?: {
    structuralComplexity: number; // 0-1 scale
    featureDensity: number; // features per unit area
    edgeCoherence: number; // 0-1 scale
  };
}

export interface MorphologicalKernel {
  size: number;
  shape: 'circle' | 'square' | 'diamond' | 'cross';
  values: number[][];
}

/**
 * Real Image Processing Infrastructure Class
 */
export class RealImageProcessor {
  private static instance: RealImageProcessor;
  
  static getInstance(): RealImageProcessor {
    if (!RealImageProcessor.instance) {
      RealImageProcessor.instance = new RealImageProcessor();
    }
    return RealImageProcessor.instance;
  }

  /**
   * Load image from URL or base64 data into real ImageData
   */
  async loadImageData(imageInput: string): Promise<RealImageData> {
    try {
      console.log('[ImageProcessor] Loading image data...');
      
      let buffer: Buffer;
      
      if (imageInput.startsWith('data:')) {
        // Handle base64 data URL
        const base64Data = imageInput.split(',')[1];
        buffer = Buffer.from(base64Data, 'base64');
      } else if (imageInput.startsWith('http')) {
        // Handle URL - fetch the image
        const response = await fetch(imageInput);
        if (!response.ok) {
          throw new Error(`Failed to fetch image: ${response.status} ${response.statusText}`);
        }
        buffer = Buffer.from(await response.arrayBuffer());
      } else {
        throw new Error('Unsupported image input format');
      }

      // Use Sharp to get image metadata and raw pixel data
      const image = sharp(buffer);
      const metadata = await image.metadata();
      
      if (!metadata.width || !metadata.height) {
        throw new Error('Invalid image metadata');
      }

      // Get raw RGBA pixel data
      const { data, info } = await image
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const imageData: RealImageData = {
        data: new Uint8ClampedArray(data),
        width: info.width,
        height: info.height,
        channels: info.channels,
        colorSpace: 'srgb'
      };

      console.log(`[ImageProcessor] ✅ Loaded ${info.width}x${info.height} image with ${info.channels} channels`);
      
      return imageData;

    } catch (error) {
      console.error('[ImageProcessor] ❌ Failed to load image data:', error);
      throw new GhostPipelineError(
        `Image loading failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'IMAGE_LOAD_FAILED',
        'analysis',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Convert RealImageData back to base64 data URL
   */
  async imageDataToBase64(imageData: RealImageData, format: 'png' | 'jpeg' = 'png'): Promise<string> {
    try {
      console.log(`[ImageProcessor] Converting ${imageData.width}x${imageData.height} image to ${format}...`);
      
      // Create Sharp instance from raw pixel data
      const image = sharp(Buffer.from(imageData.data), {
        raw: {
          width: imageData.width,
          height: imageData.height,
          channels: imageData.channels
        }
      });

      // Convert to desired format
      const buffer = format === 'png' 
        ? await image.png().toBuffer()
        : await image.jpeg({ quality: 95 }).toBuffer();

      const base64 = buffer.toString('base64');
      const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
      
      console.log(`[ImageProcessor] ✅ Converted to ${format} (${(buffer.length / 1024).toFixed(1)}KB)`);
      
      return `data:${mimeType};base64,${base64}`;

    } catch (error) {
      console.error('[ImageProcessor] ❌ Failed to convert image data:', error);
      throw new GhostPipelineError(
        `Image conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'IMAGE_CONVERSION_FAILED',
        'analysis',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Create Canvas instance
   */
  async createCanvas(width: number, height: number): Promise<Canvas> {
    try {
      console.log(`[ImageProcessor] Creating canvas: ${width}x${height}`);
      const canvas = createCanvas(width, height);
      return canvas;
    } catch (error) {
      console.error('[ImageProcessor] ❌ Failed to create canvas:', error);
      throw new GhostPipelineError(
        `Canvas creation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'CANVAS_CREATION_FAILED',
        'analysis',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Real morphological erosion with custom kernels
   */
  async applyErosion(
    imageData: RealImageData, 
    kernelSize: number = 3, 
    iterations: number = 1
  ): Promise<RealImageData> {
    try {
      console.log(`[ImageProcessor] Applying erosion: ${kernelSize}x${kernelSize} kernel, ${iterations} iterations`);
      
      let currentData = { ...imageData, data: new Uint8ClampedArray(imageData.data) };
      const kernel = this.createMorphologicalKernel(kernelSize, 'circle');
      
      for (let iter = 0; iter < iterations; iter++) {
        currentData = await this.applySingleErosion(currentData, kernel);
        console.log(`[ImageProcessor] Completed erosion iteration ${iter + 1}/${iterations}`);
      }
      
      console.log('[ImageProcessor] ✅ Erosion completed');
      return currentData;

    } catch (error) {
      console.error('[ImageProcessor] ❌ Erosion failed:', error);
      throw error;
    }
  }

  /**
   * Real morphological dilation
   */
  async applyDilation(
    imageData: RealImageData, 
    kernelSize: number = 3, 
    iterations: number = 1
  ): Promise<RealImageData> {
    try {
      console.log(`[ImageProcessor] Applying dilation: ${kernelSize}x${kernelSize} kernel, ${iterations} iterations`);
      
      let currentData = { ...imageData, data: new Uint8ClampedArray(imageData.data) };
      const kernel = this.createMorphologicalKernel(kernelSize, 'circle');
      
      for (let iter = 0; iter < iterations; iter++) {
        currentData = await this.applySingleDilation(currentData, kernel);
        console.log(`[ImageProcessor] Completed dilation iteration ${iter + 1}/${iterations}`);
      }
      
      console.log('[ImageProcessor] ✅ Dilation completed');
      return currentData;

    } catch (error) {
      console.error('[ImageProcessor] ❌ Dilation failed:', error);
      throw error;
    }
  }

  /**
   * Real bilateral filtering for noise reduction
   */
  async applyBilateralFilter(
    imageData: RealImageData,
    d: number = 9,
    sigmaColor: number = 75,
    sigmaSpace: number = 75
  ): Promise<RealImageData> {
    try {
      console.log(`[ImageProcessor] Applying bilateral filter: d=${d}, σColor=${sigmaColor}, σSpace=${sigmaSpace}`);
      
      const filtered = { ...imageData, data: new Uint8ClampedArray(imageData.data) };
      const { width, height, data } = imageData;
      const halfD = Math.floor(d / 2);
      
      // Pre-compute spatial weights
      const spatialWeights = this.computeSpatialWeights(d, sigmaSpace);
      
      for (let y = halfD; y < height - halfD; y++) {
        for (let x = halfD; x < width - halfD; x++) {
          const centerIdx = (y * width + x) * 4;
          const centerR = data[centerIdx];
          const centerG = data[centerIdx + 1];
          const centerB = data[centerIdx + 2];
          
          let weightSum = 0;
          let filteredR = 0, filteredG = 0, filteredB = 0;
          
          // Apply bilateral filter in neighborhood
          for (let dy = -halfD; dy <= halfD; dy++) {
            for (let dx = -halfD; dx <= halfD; dx++) {
              const neighborIdx = ((y + dy) * width + (x + dx)) * 4;
              const neighborR = data[neighborIdx];
              const neighborG = data[neighborIdx + 1];
              const neighborB = data[neighborIdx + 2];
              
              // Calculate color distance
              const colorDist = Math.sqrt(
                Math.pow(centerR - neighborR, 2) +
                Math.pow(centerG - neighborG, 2) +
                Math.pow(centerB - neighborB, 2)
              );
              
              // Calculate weights
              const spatialWeight = spatialWeights[dy + halfD][dx + halfD];
              const colorWeight = Math.exp(-(colorDist * colorDist) / (2 * sigmaColor * sigmaColor));
              const totalWeight = spatialWeight * colorWeight;
              
              weightSum += totalWeight;
              filteredR += neighborR * totalWeight;
              filteredG += neighborG * totalWeight;
              filteredB += neighborB * totalWeight;
            }
          }
          
          // Normalize and assign
          if (weightSum > 0) {
            filtered.data[centerIdx] = Math.round(filteredR / weightSum);
            filtered.data[centerIdx + 1] = Math.round(filteredG / weightSum);
            filtered.data[centerIdx + 2] = Math.round(filteredB / weightSum);
            // Keep original alpha
            filtered.data[centerIdx + 3] = data[centerIdx + 3];
          }
        }
      }
      
      console.log('[ImageProcessor] ✅ Bilateral filtering completed');
      return filtered;

    } catch (error) {
      console.error('[ImageProcessor] ❌ Bilateral filtering failed:', error);
      throw error;
    }
  }

  /**
   * Real hole filling with flood fill algorithm
   */
  async fillHoles(
    imageData: RealImageData,
    minHoleSize: number = 10,
    maxHoleSize: number = 1000,
    connectivity: 4 | 8 = 8
  ): Promise<RealImageData> {
    try {
      console.log(`[ImageProcessor] Filling holes: ${minHoleSize}-${maxHoleSize} pixels, ${connectivity}-connectivity`);
      
      const filled = { ...imageData, data: new Uint8ClampedArray(imageData.data) };
      const { width, height, data } = filled;
      const visited = new Set<number>();
      let holesFound = 0;
      let pixelsFilled = 0;
      
      // Find and fill holes
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;
          
          if (visited.has(idx)) continue;
          
          const pixelIdx = idx * 4;
          const alpha = data[pixelIdx + 3];
          
          // Look for transparent pixels (holes)
          if (alpha < 128) {
            const holePixels = this.floodFillFindHole(filled, x, y, visited, connectivity);
            
            if (holePixels.length >= minHoleSize && holePixels.length <= maxHoleSize) {
              // Fill the hole
              for (const pixel of holePixels) {
                const fillIdx = pixel * 4;
                data[fillIdx + 3] = 255; // Set alpha to opaque
              }
              holesFound++;
              pixelsFilled += holePixels.length;
              console.log(`[ImageProcessor] Filled hole ${holesFound}: ${holePixels.length} pixels`);
            }
          }
        }
      }
      
      console.log(`[ImageProcessor] ✅ Hole filling completed: ${holesFound} holes, ${pixelsFilled} pixels filled`);
      return filled;

    } catch (error) {
      console.error('[ImageProcessor] ❌ Hole filling failed:', error);
      throw error;
    }
  }

  /**
   * Enhanced edge analysis with advanced computer vision algorithms
   */
  async analyzeEdges(imageData: RealImageData): Promise<EdgeAnalysisResult> {
    try {
      console.log('[ImageProcessor] Analyzing edges with advanced CV algorithms...');
      
      const { width, height, data } = imageData;
      
      // Convert to grayscale for better edge detection
      const grayscale = this.convertToGrayscale(imageData);
      
      // Apply Gaussian blur to reduce noise (σ = 1.0)
      const blurred = this.applyGaussianBlur(grayscale, 1.0);
      
      // Multi-scale edge detection for robustness
      const sobelResult = this.applySobelOperator(blurred, width, height);
      const cannyResult = this.applyCannyEdgeDetector(blurred, width, height, 50, 150);
      const laplacianResult = this.applyLaplacianOperator(blurred, width, height);
      
      // Combine edge detection results with weighted fusion
      const combinedEdges = this.combineEdgeDetections(sobelResult, cannyResult, laplacianResult);
      
      // Extract edge pixels with orientation information
      const edgePixels = this.extractEdgePixelsWithOrientation(combinedEdges, width, height);
      
      // Calculate basic edge metrics
      const totalEdgeStrength = edgePixels.reduce((sum, edge) => sum + edge.strength, 0);
      const averageRoughness = edgePixels.length > 0 ? totalEdgeStrength / edgePixels.length : 0;
      const edgeIntensity = edgePixels.length / (width * height);
      const smoothnessScore = Math.max(0, 1 - averageRoughness);
      
      // Advanced edge analysis metrics
      const edgeContinuity = this.calculateEdgeContinuity(edgePixels, width, height);
      const orientationMetrics = this.analyzeEdgeOrientations(edgePixels);
      const morphologyMetrics = this.analyzeMorphology(combinedEdges, width, height);
      
      console.log(`[ImageProcessor] ✅ Enhanced edge analysis completed:`);
      console.log(`[ImageProcessor]   Edge pixels: ${edgePixels.length}`);
      console.log(`[ImageProcessor]   Average roughness: ${averageRoughness.toFixed(3)}`);
      console.log(`[ImageProcessor]   Edge intensity: ${edgeIntensity.toFixed(3)}`);
      console.log(`[ImageProcessor]   Smoothness score: ${smoothnessScore.toFixed(3)}`);
      console.log(`[ImageProcessor]   Edge continuity: ${edgeContinuity.toFixed(3)}`);
      console.log(`[ImageProcessor]   Dominant orientation: ${orientationMetrics.dominantOrientation.toFixed(1)}°`);
      console.log(`[ImageProcessor]   Structural complexity: ${morphologyMetrics.structuralComplexity.toFixed(3)}`);
      
      return {
        edgePixels,
        averageRoughness,
        edgeIntensity,
        smoothnessScore,
        edgeContinuity,
        orientationMetrics,
        morphologyMetrics
      };

    } catch (error) {
      console.error('[ImageProcessor] ❌ Enhanced edge analysis failed:', error);
      throw error;
    }
  }

  /**
   * Analyze bilateral symmetry of an image
   */
  async analyzeSymmetry(
    imageData: RealImageData | ImageData,
    options: {
      axis: 'vertical' | 'horizontal';
      tolerance: number;
    }
  ): Promise<{ score: number; centerLine?: number; asymmetryRegions?: Array<{ x: number; y: number; size: number }> }> {
    try {
      console.log(`[ImageProcessor] Analyzing ${options.axis} symmetry with tolerance ${options.tolerance}...`);
      
      const realImageData = this.ensureRealImageData(imageData);
      const { width, height, data } = realImageData;
      
      let score = 0;
      let asymmetryRegions: Array<{ x: number; y: number; size: number }> = [];
      let centerLine: number;
      
      if (options.axis === 'vertical') {
        centerLine = Math.floor(width / 2);
        let totalComparisons = 0;
        let matchingPixels = 0;
        
        // Compare left and right halves
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < centerLine; x++) {
            const leftIdx = (y * width + x) * 4;
            const rightIdx = (y * width + (width - 1 - x)) * 4;
            
            if (leftIdx < data.length && rightIdx < data.length) {
              const leftR = data[leftIdx];
              const leftG = data[leftIdx + 1];
              const leftB = data[leftIdx + 2];
              const leftA = data[leftIdx + 3];
              
              const rightR = data[rightIdx];
              const rightG = data[rightIdx + 1];
              const rightB = data[rightIdx + 2];
              const rightA = data[rightIdx + 3];
              
              // Calculate color difference
              const colorDiff = Math.sqrt(
                Math.pow(leftR - rightR, 2) +
                Math.pow(leftG - rightG, 2) +
                Math.pow(leftB - rightB, 2)
              ) / 441.67; // Normalize to 0-1 (sqrt(255²*3))
              
              const alphaDiff = Math.abs(leftA - rightA) / 255;
              const totalDiff = (colorDiff + alphaDiff) / 2;
              
              totalComparisons++;
              
              if (totalDiff <= options.tolerance) {
                matchingPixels++;
              } else if (totalDiff > options.tolerance * 2) {
                // Mark significant asymmetry regions
                asymmetryRegions.push({ x, y, size: Math.floor(totalDiff * 10) });
              }
            }
          }
        }
        
        score = totalComparisons > 0 ? matchingPixels / totalComparisons : 0;
        
      } else { // horizontal
        centerLine = Math.floor(height / 2);
        let totalComparisons = 0;
        let matchingPixels = 0;
        
        // Compare top and bottom halves
        for (let y = 0; y < centerLine; y++) {
          for (let x = 0; x < width; x++) {
            const topIdx = (y * width + x) * 4;
            const bottomIdx = ((height - 1 - y) * width + x) * 4;
            
            if (topIdx < data.length && bottomIdx < data.length) {
              const topR = data[topIdx];
              const topG = data[topIdx + 1];
              const topB = data[topIdx + 2];
              const topA = data[topIdx + 3];
              
              const bottomR = data[bottomIdx];
              const bottomG = data[bottomIdx + 1];
              const bottomB = data[bottomIdx + 2];
              const bottomA = data[bottomIdx + 3];
              
              // Calculate color difference
              const colorDiff = Math.sqrt(
                Math.pow(topR - bottomR, 2) +
                Math.pow(topG - bottomG, 2) +
                Math.pow(topB - bottomB, 2)
              ) / 441.67; // Normalize to 0-1
              
              const alphaDiff = Math.abs(topA - bottomA) / 255;
              const totalDiff = (colorDiff + alphaDiff) / 2;
              
              totalComparisons++;
              
              if (totalDiff <= options.tolerance) {
                matchingPixels++;
              } else if (totalDiff > options.tolerance * 2) {
                asymmetryRegions.push({ x, y, size: Math.floor(totalDiff * 10) });
              }
            }
          }
        }
        
        score = totalComparisons > 0 ? matchingPixels / totalComparisons : 0;
      }
      
      console.log(`[ImageProcessor] ✅ Symmetry analysis completed:`);
      console.log(`[ImageProcessor]   ${options.axis} symmetry score: ${(score * 100).toFixed(1)}%`);
      console.log(`[ImageProcessor]   Center line: ${centerLine}px`);
      console.log(`[ImageProcessor]   Asymmetry regions: ${asymmetryRegions.length}`);
      
      return {
        score,
        centerLine,
        asymmetryRegions: asymmetryRegions.slice(0, 10) // Limit to top 10 asymmetry regions
      };
      
    } catch (error) {
      console.error('[ImageProcessor] ❌ Symmetry analysis failed:', error);
      throw new GhostPipelineError(
        `Symmetry analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SYMMETRY_ANALYSIS_FAILED',
        'analysis',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Real color analysis with ΔE calculations
   */
  async analyzeColors(
    imageData1: RealImageData,
    imageData2?: RealImageData
  ): Promise<ColorAnalysis> {
    try {
      console.log('[ImageProcessor] Analyzing colors...');
      
      const { width, height, data } = imageData1;
      const pixelCount = width * height;
      
      let totalR = 0, totalG = 0, totalB = 0;
      let totalBrightness = 0;
      const colorCounts = new Map<string, number>();
      
      // Analyze color distribution
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const alpha = data[i + 3];
        
        if (alpha > 128) { // Only count non-transparent pixels
          totalR += r;
          totalG += g;
          totalB += b;
          
          const brightness = (r + g + b) / 3;
          totalBrightness += brightness;
          
          // Quantize colors for dominant color analysis
          const quantizedR = Math.floor(r / 32) * 32;
          const quantizedG = Math.floor(g / 32) * 32;
          const quantizedB = Math.floor(b / 32) * 32;
          const colorKey = `${quantizedR},${quantizedG},${quantizedB}`;
          
          colorCounts.set(colorKey, (colorCounts.get(colorKey) || 0) + 1);
        }
      }
      
      const averageColor: [number, number, number] = [
        Math.round(totalR / pixelCount),
        Math.round(totalG / pixelCount),
        Math.round(totalB / pixelCount)
      ];
      
      const brightness = totalBrightness / (pixelCount * 255);
      
      // Find dominant colors
      const dominantColors = Array.from(colorCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([colorKey, count]) => {
          const [r, g, b] = colorKey.split(',').map(Number);
          return {
            color: [r, g, b] as [number, number, number],
            percentage: count / pixelCount
          };
        });
      
      // Calculate ΔE if second image provided
      let deltaE = 0;
      if (imageData2) {
        const avgColor2 = this.calculateAverageColor(imageData2);
        deltaE = this.calculateDeltaE(averageColor, avgColor2);
      }
      
      // Calculate contrast (simplified)
      const contrast = this.calculateContrast(imageData1);
      
      console.log(`[ImageProcessor] ✅ Color analysis completed:`);
      console.log(`[ImageProcessor]   Average color: RGB(${averageColor.join(', ')})`);
      console.log(`[ImageProcessor]   Brightness: ${(brightness * 100).toFixed(1)}%`);
      console.log(`[ImageProcessor]   Contrast: ${(contrast * 100).toFixed(1)}%`);
      if (imageData2) {
        console.log(`[ImageProcessor]   ΔE: ${deltaE.toFixed(2)}`);
      }
      
      return {
        deltaE,
        averageColor,
        dominantColors,
        colorSpace: 'srgb',
        brightness,
        contrast
      };

    } catch (error) {
      console.error('[ImageProcessor] ❌ Color analysis failed:', error);
      throw error;
    }
  }

  /**
   * Real image cropping with Sharp precision
   */
  async cropImage(
    imageInput: string,
    x: number,
    y: number,
    width: number,
    height: number
  ): Promise<string> {
    try {
      console.log(`[ImageProcessor] Cropping image: ${width}x${height} at (${x}, ${y})`);
      
      let buffer: Buffer;
      
      if (imageInput.startsWith('data:')) {
        const base64Data = imageInput.split(',')[1];
        buffer = Buffer.from(base64Data, 'base64');
      } else if (imageInput.startsWith('http')) {
        const response = await fetch(imageInput);
        buffer = Buffer.from(await response.arrayBuffer());
      } else {
        throw new Error('Unsupported image input format');
      }

      // Use Sharp for precise cropping
      const croppedBuffer = await sharp(buffer)
        .extract({ left: Math.round(x), top: Math.round(y), width: Math.round(width), height: Math.round(height) })
        .png()
        .toBuffer();

      const base64 = croppedBuffer.toString('base64');
      const result = `data:image/png;base64,${base64}`;
      
      console.log(`[ImageProcessor] ✅ Cropped to ${width}x${height} (${(croppedBuffer.length / 1024).toFixed(1)}KB)`);
      
      return result;

    } catch (error) {
      console.error('[ImageProcessor] ❌ Cropping failed:', error);
      throw new GhostPipelineError(
        `Image cropping failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'IMAGE_CROP_FAILED',
        'analysis',
        error instanceof Error ? error : undefined
      );
    }
  }

  // Private helper methods

  private createMorphologicalKernel(size: number, shape: 'circle' | 'square' | 'diamond'): MorphologicalKernel {
    const kernel: number[][] = [];
    const center = Math.floor(size / 2);
    
    for (let y = 0; y < size; y++) {
      kernel[y] = [];
      for (let x = 0; x < size; x++) {
        const dx = x - center;
        const dy = y - center;
        
        switch (shape) {
          case 'circle':
            kernel[y][x] = (dx * dx + dy * dy <= center * center) ? 1 : 0;
            break;
          case 'square':
            kernel[y][x] = 1;
            break;
          case 'diamond':
            kernel[y][x] = (Math.abs(dx) + Math.abs(dy) <= center) ? 1 : 0;
            break;
        }
      }
    }
    
    return { size, shape, values: kernel };
  }

  private async applySingleErosion(imageData: RealImageData, kernel: MorphologicalKernel): Promise<RealImageData> {
    const { width, height, data } = imageData;
    const result = { ...imageData, data: new Uint8ClampedArray(data) };
    const halfKernel = Math.floor(kernel.size / 2);
    
    for (let y = halfKernel; y < height - halfKernel; y++) {
      for (let x = halfKernel; x < width - halfKernel; x++) {
        const centerIdx = (y * width + x) * 4;
        
        let minAlpha = 255;
        
        // Apply erosion kernel
        for (let ky = 0; ky < kernel.size; ky++) {
          for (let kx = 0; kx < kernel.size; kx++) {
            if (kernel.values[ky][kx] === 1) {
              const neighborY = y + ky - halfKernel;
              const neighborX = x + kx - halfKernel;
              const neighborIdx = (neighborY * width + neighborX) * 4;
              minAlpha = Math.min(minAlpha, data[neighborIdx + 3]);
            }
          }
        }
        
        result.data[centerIdx + 3] = minAlpha;
      }
    }
    
    return result;
  }

  private async applySingleDilation(imageData: RealImageData, kernel: MorphologicalKernel): Promise<RealImageData> {
    const { width, height, data } = imageData;
    const result = { ...imageData, data: new Uint8ClampedArray(data) };
    const halfKernel = Math.floor(kernel.size / 2);
    
    for (let y = halfKernel; y < height - halfKernel; y++) {
      for (let x = halfKernel; x < width - halfKernel; x++) {
        const centerIdx = (y * width + x) * 4;
        
        let maxAlpha = 0;
        
        // Apply dilation kernel
        for (let ky = 0; ky < kernel.size; ky++) {
          for (let kx = 0; kx < kernel.size; kx++) {
            if (kernel.values[ky][kx] === 1) {
              const neighborY = y + ky - halfKernel;
              const neighborX = x + kx - halfKernel;
              const neighborIdx = (neighborY * width + neighborX) * 4;
              maxAlpha = Math.max(maxAlpha, data[neighborIdx + 3]);
            }
          }
        }
        
        result.data[centerIdx + 3] = maxAlpha;
      }
    }
    
    return result;
  }

  private computeSpatialWeights(d: number, sigmaSpace: number): number[][] {
    const weights: number[][] = [];
    const halfD = Math.floor(d / 2);
    
    for (let dy = -halfD; dy <= halfD; dy++) {
      weights[dy + halfD] = [];
      for (let dx = -halfD; dx <= halfD; dx++) {
        const spatialDist = Math.sqrt(dx * dx + dy * dy);
        weights[dy + halfD][dx + halfD] = Math.exp(-(spatialDist * spatialDist) / (2 * sigmaSpace * sigmaSpace));
      }
    }
    
    return weights;
  }

  private floodFillFindHole(
    imageData: RealImageData,
    startX: number,
    startY: number,
    visited: Set<number>,
    connectivity: 4 | 8
  ): number[] {
    const { width, height, data } = imageData;
    const holePixels: number[] = [];
    const stack: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
    
    const directions = connectivity === 8 
      ? [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]
      : [[-1, 0], [1, 0], [0, -1], [0, 1]];
    
    while (stack.length > 0) {
      const { x, y } = stack.pop()!;
      const idx = y * width + x;
      
      if (visited.has(idx)) continue;
      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      
      const pixelIdx = idx * 4;
      const alpha = data[pixelIdx + 3];
      
      if (alpha >= 128) continue; // Not a hole
      
      visited.add(idx);
      holePixels.push(idx);
      
      // Add neighbors to stack
      for (const [dx, dy] of directions) {
        stack.push({ x: x + dx, y: y + dy });
      }
    }
    
    return holePixels;
  }

  private calculateAverageColor(imageData: RealImageData): [number, number, number] {
    const { data } = imageData;
    let totalR = 0, totalG = 0, totalB = 0, count = 0;
    
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 128) { // Non-transparent pixels
        totalR += data[i];
        totalG += data[i + 1];
        totalB += data[i + 2];
        count++;
      }
    }
    
    return count > 0 
      ? [Math.round(totalR / count), Math.round(totalG / count), Math.round(totalB / count)]
      : [0, 0, 0];
  }

  private calculateDeltaE(color1: [number, number, number], color2: [number, number, number]): number {
    // Convert RGB to CIE LAB color space for accurate ΔE calculation
    const lab1 = this.rgbToLab(color1[0], color1[1], color1[2]);
    const lab2 = this.rgbToLab(color2[0], color2[1], color2[2]);
    
    // Calculate ΔE*ab (CIE76 formula) - industry standard for color difference
    const deltaL = lab2.l - lab1.l;
    const deltaA = lab2.a - lab1.a;
    const deltaB = lab2.b - lab1.b;
    
    const deltaE = Math.sqrt(
      deltaL * deltaL + 
      deltaA * deltaA + 
      deltaB * deltaB
    );
    
    console.log(`[ImageProcessor] ΔE calculation: L*a*b* (${lab1.l.toFixed(1)}, ${lab1.a.toFixed(1)}, ${lab1.b.toFixed(1)}) → (${lab2.l.toFixed(1)}, ${lab2.a.toFixed(1)}, ${lab2.b.toFixed(1)}) = ${deltaE.toFixed(2)}`);
    
    return deltaE;
  }

  /**
   * Convert RGB to CIE LAB color space for accurate color analysis
   */
  private rgbToLab(r: number, g: number, b: number): { l: number; a: number; b: number } {
    // Step 1: RGB to XYZ conversion
    let rLinear = r / 255.0;
    let gLinear = g / 255.0;
    let bLinear = b / 255.0;

    // Apply gamma correction (sRGB to linear RGB)
    rLinear = rLinear > 0.04045 ? Math.pow((rLinear + 0.055) / 1.055, 2.4) : rLinear / 12.92;
    gLinear = gLinear > 0.04045 ? Math.pow((gLinear + 0.055) / 1.055, 2.4) : gLinear / 12.92;
    bLinear = bLinear > 0.04045 ? Math.pow((bLinear + 0.055) / 1.055, 2.4) : bLinear / 12.92;

    // Convert to XYZ using sRGB matrix
    const x = rLinear * 0.4124564 + gLinear * 0.3575761 + bLinear * 0.1804375;
    const y = rLinear * 0.2126729 + gLinear * 0.7151522 + bLinear * 0.0721750;
    const z = rLinear * 0.0193339 + gLinear * 0.1191920 + bLinear * 0.9503041;

    // Step 2: XYZ to LAB conversion
    // Normalize by D65 illuminant
    const xn = 0.95047; // D65 white point
    const yn = 1.00000;
    const zn = 1.08883;

    const fx = this.labFunction(x / xn);
    const fy = this.labFunction(y / yn);
    const fz = this.labFunction(z / zn);

    const L = 116 * fy - 16;
    const A = 500 * (fx - fy);
    const B = 200 * (fy - fz);

    return { l: L, a: A, b: B };
  }

  /**
   * CIE LAB f(t) function for color space conversion
   */
  private labFunction(t: number): number {
    const delta = 6.0 / 29.0;
    return t > delta * delta * delta 
      ? Math.pow(t, 1.0 / 3.0) 
      : t / (3 * delta * delta) + 4.0 / 29.0;
  }

  private calculateContrast(imageData: RealImageData): number {
    const { data } = imageData;
    let max = 0;
    let min = 255;
    let hasPixels = false;
    
    // Calculate min/max in a single loop without creating large arrays
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 128) { // Only consider opaque pixels
        const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
        max = Math.max(max, brightness);
        min = Math.min(min, brightness);
        hasPixels = true;
      }
    }
    
    if (!hasPixels) return 0;
    
    return (max - min) / 255; // Normalized contrast
  }

  /**
   * Morphological erosion operation
   */
  async morphologicalErosion(
    imageData: RealImageData,
    options: {
      kernelSize: number;
      kernelShape: 'circular' | 'square' | 'cross';
      iterations: number;
    }
  ): Promise<RealImageData> {
    try {
      console.log(`[ImageProcessor] Applying morphological erosion: ${options.kernelSize}px, ${options.iterations} iterations`);
      
      const { width, height, data } = imageData;
      let currentData = new Uint8ClampedArray(data);
      
      // Apply erosion iterations
      for (let iter = 0; iter < options.iterations; iter++) {
        currentData = this.applyErosionKernel(currentData, width, height, options.kernelSize, options.kernelShape);
      }
      
      const result: RealImageData = {
        data: currentData,
        width,
        height,
        channels: imageData.channels,
        colorSpace: imageData.colorSpace
      };
      
      console.log(`[ImageProcessor] ✅ Morphological erosion completed`);
      return result;
      
    } catch (error) {
      throw new GhostPipelineError(
        `Morphological erosion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'MORPHOLOGICAL_EROSION_FAILED',
        'analysis',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Apply erosion kernel to image data
   */
  private applyErosionKernel(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    kernelSize: number,
    kernelShape: 'circular' | 'square' | 'cross'
  ): Uint8ClampedArray {
    const result = new Uint8ClampedArray(data);
    const kernelCenter = Math.floor(kernelSize / 2);
    
    // Create kernel pattern
    const kernel = this.createKernelPattern(kernelSize, kernelShape);
    
    // Apply erosion: a pixel is kept only if ALL kernel positions are white
    for (let y = kernelCenter; y < height - kernelCenter; y++) {
      for (let x = kernelCenter; x < width - kernelCenter; x++) {
        let shouldErode = false;
        
        // Check all kernel positions
        for (let ky = 0; ky < kernelSize; ky++) {
          for (let kx = 0; kx < kernelSize; kx++) {
            if (kernel[ky][kx]) {
              const px = x + kx - kernelCenter;
              const py = y + ky - kernelCenter;
              const pixelIndex = (py * width + px) * 4;
              
              // If any kernel position is black, erode this pixel
              if (data[pixelIndex] < 128) { // Threshold for binary mask
                shouldErode = true;
                break;
              }
            }
          }
          if (shouldErode) break;
        }
        
        // Apply erosion result
        const pixelIndex = (y * width + x) * 4;
        if (shouldErode) {
          result[pixelIndex] = 0;     // R
          result[pixelIndex + 1] = 0; // G
          result[pixelIndex + 2] = 0; // B
          // Alpha remains unchanged
        }
      }
    }
    
    return result;
  }

  /**
   * Create kernel pattern based on shape
   */
  private createKernelPattern(size: number, shape: 'circular' | 'square' | 'cross'): boolean[][] {
    const kernel: boolean[][] = [];
    const center = Math.floor(size / 2);
    
    for (let y = 0; y < size; y++) {
      kernel[y] = [];
      for (let x = 0; x < size; x++) {
        const dx = x - center;
        const dy = y - center;
        
        switch (shape) {
          case 'circular':
            kernel[y][x] = (dx * dx + dy * dy) <= (center * center);
            break;
          case 'cross':
            kernel[y][x] = (dx === 0) || (dy === 0);
            break;
          case 'square':
          default:
            kernel[y][x] = true;
            break;
        }
      }
    }
    
    return kernel;
  }

  /**
   * Fill holes in mask using flood fill algorithm
   */
  async fillHoles(
    imageData: RealImageData,
    options: {
      maxHoleSize: number;
      connectivity: 4 | 8;
    }
  ): Promise<RealImageData> {
    try {
      console.log(`[ImageProcessor] Filling holes (max size: ${options.maxHoleSize}px)...`);
      
      const { width, height, data } = imageData;
      const result = new Uint8ClampedArray(data);
      const visited = new Array(width * height).fill(false);
      
      // Find and fill holes smaller than maxHoleSize
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const index = y * width + x;
          const pixelIndex = index * 4;
          
          // Check if this is a background pixel (hole) that hasn't been visited
          if (data[pixelIndex + 3] < 128 && !visited[index]) {
            const holePixels = this.floodFillGetSize(result, x, y, width, height, visited, options.connectivity);
            
            // If hole is small enough, fill it
            if (holePixels.length <= options.maxHoleSize) {
              this.fillHolePixels(result, holePixels, width);
              console.log(`[ImageProcessor] Filled hole of ${holePixels.length} pixels at (${x}, ${y})`);
            }
          }
        }
      }
      
      const resultData: RealImageData = {
        data: result,
        width,
        height,
        channels: imageData.channels,
        colorSpace: imageData.colorSpace
      };
      
      console.log(`[ImageProcessor] ✅ Hole filling completed`);
      return resultData;
      
    } catch (error) {
      throw new GhostPipelineError(
        `Hole filling failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'HOLE_FILLING_FAILED',
        'analysis',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Flood fill to get the size of a hole without filling it
   */
  private floodFillGetSize(
    data: Uint8ClampedArray,
    startX: number,
    startY: number,
    width: number,
    height: number,
    visited: boolean[],
    connectivity: 4 | 8
  ): Array<{x: number, y: number}> {
    const pixels: Array<{x: number, y: number}> = [];
    const stack = [{x: startX, y: startY}];
    
    // Define connectivity patterns
    const neighbors = connectivity === 8 
      ? [[-1,-1], [-1,0], [-1,1], [0,-1], [0,1], [1,-1], [1,0], [1,1]]  // 8-connectivity
      : [[-1,0], [1,0], [0,-1], [0,1]]; // 4-connectivity
    
    while (stack.length > 0) {
      const {x, y} = stack.pop()!;
      
      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      
      const index = y * width + x;
      const pixelIndex = index * 4;
      
      if (visited[index] || data[pixelIndex + 3] >= 128) continue; // Already visited or not a hole
      
      visited[index] = true;
      pixels.push({x, y});
      
      // Add neighbors to stack
      for (const [dx, dy] of neighbors) {
        stack.push({x: x + dx, y: y + dy});
      }
    }
    
    return pixels;
  }

  /**
   * Fill the pixels of a detected hole
   */
  private fillHolePixels(data: Uint8ClampedArray, pixels: Array<{x: number, y: number}>, width: number): void {
    for (const {x, y} of pixels) {
      const pixelIndex = (y * width + x) * 4;
      
      // Fill with white (foreground) pixel
      data[pixelIndex] = 255;     // R
      data[pixelIndex + 1] = 255; // G
      data[pixelIndex + 2] = 255; // B
      data[pixelIndex + 3] = 255; // A (fully opaque)
    }
  }

  /**
   * Crop image to specified region
   */
  async cropImage(
    imageInput: string,
    x: number,
    y: number,
    width: number,
    height: number
  ): Promise<RealImageData> {
    try {
      console.log(`[ImageProcessor] Cropping image: ${x},${y} ${width}x${height}`);
      
      const sharp = await this.ensureSharp();
      
      // Load and crop the image
      const buffer = await sharp(imageInput)
        .extract({ left: x, top: y, width, height })
        .raw()
        .toBuffer({ resolveWithObject: true });
      
      const result: RealImageData = {
        data: new Uint8ClampedArray(buffer.data),
        width: buffer.info.width,
        height: buffer.info.height,
        channels: buffer.info.channels,
        colorSpace: 'srgb'
      };
      
      console.log(`[ImageProcessor] ✅ Cropped to ${result.width}x${result.height}`);
      return result;
      
    } catch (error) {
      throw new GhostPipelineError(
        `Failed to crop image: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'CROP_IMAGE_FAILED',
        'analysis',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Save ImageData as data URL
   */
  async saveAsDataUrl(imageData: ImageData | RealImageData, format: 'png' | 'jpeg' = 'png'): Promise<string> {
    try {
      console.log(`[ImageProcessor] Converting ImageData to ${format} data URL...`);
      
      // Convert to RealImageData if needed
      const realImageData = this.ensureRealImageData(imageData);
      
      // Use the existing imageDataToBase64 method
      return await this.imageDataToBase64(realImageData, format);
      
    } catch (error) {
      throw new GhostPipelineError(
        `Failed to save as data URL: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SAVE_DATA_URL_FAILED',
        'analysis',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Ensure ImageData is converted to RealImageData format
   */
  private ensureRealImageData(imageData: ImageData | RealImageData): RealImageData {
    if ('channels' in imageData) {
      return imageData as RealImageData;
    }
    
    // Convert browser ImageData to RealImageData
    return {
      data: imageData.data,
      width: imageData.width,
      height: imageData.height,
      channels: 4, // RGBA
      colorSpace: imageData.colorSpace || 'srgb'
    };
  }

  // ===================================================================
  // Advanced Computer Vision Helper Methods for Enhanced Edge Analysis
  // ===================================================================

  /**
   * Convert RGBA image to grayscale for edge detection
   */
  private convertToGrayscale(imageData: RealImageData): Float32Array {
    const { data } = imageData;
    const grayscale = new Float32Array(data.length / 4);
    
    for (let i = 0; i < data.length; i += 4) {
      // Use luminance weights for better conversion
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      grayscale[i / 4] = gray;
    }
    
    return grayscale;
  }

  /**
   * Apply Gaussian blur for noise reduction (σ = sigma)
   */
  private applyGaussianBlur(grayscale: Float32Array, sigma: number): Float32Array {
    // Simple approximation using box blur - sufficient for edge detection
    const result = new Float32Array(grayscale.length);
    const kernelSize = Math.ceil(sigma * 6); // 6-sigma rule
    const halfKernel = Math.floor(kernelSize / 2);
    
    for (let i = 0; i < grayscale.length; i++) {
      let sum = 0;
      let weight = 0;
      
      for (let j = -halfKernel; j <= halfKernel; j++) {
        const index = Math.max(0, Math.min(grayscale.length - 1, i + j));
        sum += grayscale[index];
        weight++;
      }
      
      result[i] = sum / weight;
    }
    
    return result;
  }

  /**
   * Apply Sobel operator for edge detection
   */
  private applySobelOperator(grayscale: Float32Array, width: number, height: number): Float32Array {
    const result = new Float32Array(width * height);
    const sobelX = [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]];
    const sobelY = [[-1, -2, -1], [0, 0, 0], [1, 2, 1]];
    
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let gx = 0, gy = 0;
        
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const pixelIdx = (y + ky) * width + (x + kx);
            const gray = grayscale[pixelIdx];
            
            gx += gray * sobelX[ky + 1][kx + 1];
            gy += gray * sobelY[ky + 1][kx + 1];
          }
        }
        
        const magnitude = Math.sqrt(gx * gx + gy * gy) / 255;
        result[y * width + x] = magnitude;
      }
    }
    
    return result;
  }

  /**
   * Apply Canny edge detector (simplified implementation)
   */
  private applyCannyEdgeDetector(
    grayscale: Float32Array, 
    width: number, 
    height: number, 
    lowThreshold: number = 50, 
    highThreshold: number = 150
  ): Float32Array {
    // Simplified Canny: Sobel + double thresholding + hysteresis
    const sobel = this.applySobelOperator(grayscale, width, height);
    const result = new Float32Array(width * height);
    
    // Normalize thresholds
    const low = lowThreshold / 255;
    const high = highThreshold / 255;
    
    // Double thresholding
    for (let i = 0; i < sobel.length; i++) {
      if (sobel[i] >= high) {
        result[i] = 1.0; // Strong edge
      } else if (sobel[i] >= low) {
        result[i] = 0.5; // Weak edge
      } else {
        result[i] = 0.0; // No edge
      }
    }
    
    // Simple hysteresis: connect weak edges to strong edges
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const index = y * width + x;
        
        if (result[index] === 0.5) { // Weak edge
          let hasStrongNeighbor = false;
          
          // Check 8-connected neighbors
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const neighborIndex = (y + dy) * width + (x + dx);
              if (result[neighborIndex] === 1.0) {
                hasStrongNeighbor = true;
                break;
              }
            }
            if (hasStrongNeighbor) break;
          }
          
          result[index] = hasStrongNeighbor ? 1.0 : 0.0;
        }
      }
    }
    
    return result;
  }

  /**
   * Apply Laplacian operator for edge detection
   */
  private applyLaplacianOperator(grayscale: Float32Array, width: number, height: number): Float32Array {
    const result = new Float32Array(width * height);
    // Laplacian kernel (8-connected)
    const laplacian = [
      [0, -1, 0],
      [-1, 4, -1],
      [0, -1, 0]
    ];
    
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let sum = 0;
        
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const pixelIdx = (y + ky) * width + (x + kx);
            sum += grayscale[pixelIdx] * laplacian[ky + 1][kx + 1];
          }
        }
        
        result[y * width + x] = Math.abs(sum) / 255;
      }
    }
    
    return result;
  }

  /**
   * Combine multiple edge detection results with weighted fusion
   */
  private combineEdgeDetections(
    sobel: Float32Array, 
    canny: Float32Array, 
    laplacian: Float32Array
  ): Float32Array {
    const result = new Float32Array(sobel.length);
    
    // Weighted combination: Sobel (0.4) + Canny (0.4) + Laplacian (0.2)
    for (let i = 0; i < sobel.length; i++) {
      result[i] = 0.4 * sobel[i] + 0.4 * canny[i] + 0.2 * laplacian[i];
    }
    
    return result;
  }

  /**
   * Extract edge pixels with orientation information
   */
  private extractEdgePixelsWithOrientation(
    edges: Float32Array, 
    width: number, 
    height: number
  ): Array<{ x: number; y: number; strength: number; orientation: number }> {
    const edgePixels: Array<{ x: number; y: number; strength: number; orientation: number }> = [];
    const threshold = 0.1;
    
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const index = y * width + x;
        const strength = edges[index];
        
        if (strength > threshold) {
          // Calculate gradient orientation using neighboring pixels
          const gx = edges[index + 1] - edges[index - 1];
          const gy = edges[index + width] - edges[index - width];
          const orientation = Math.atan2(gy, gx) * (180 / Math.PI);
          
          edgePixels.push({
            x,
            y,
            strength,
            orientation: orientation < 0 ? orientation + 360 : orientation
          });
        }
      }
    }
    
    return edgePixels;
  }

  /**
   * Calculate edge continuity metric
   */
  private calculateEdgeContinuity(
    edgePixels: Array<{ x: number; y: number; strength: number; orientation?: number }>, 
    width: number, 
    height: number
  ): number {
    if (edgePixels.length === 0) return 0;
    
    let continuousEdges = 0;
    const neighborDistance = 2; // Check within 2 pixels
    
    for (const edge of edgePixels) {
      // Count how many other edge pixels are nearby
      let neighbors = 0;
      
      for (const other of edgePixels) {
        if (edge === other) continue;
        
        const dx = edge.x - other.x;
        const dy = edge.y - other.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance <= neighborDistance) {
          neighbors++;
        }
      }
      
      if (neighbors >= 2) { // Edge is part of a continuous structure
        continuousEdges++;
      }
    }
    
    return continuousEdges / edgePixels.length;
  }

  /**
   * Analyze edge orientations for directionality metrics
   */
  private analyzeEdgeOrientations(
    edgePixels: Array<{ x: number; y: number; strength: number; orientation?: number }>
  ): { dominantOrientation: number; orientationVariance: number; directionality: number } {
    if (edgePixels.length === 0) {
      return { dominantOrientation: 0, orientationVariance: 1, directionality: 0 };
    }
    
    const orientations = edgePixels
      .filter(edge => edge.orientation !== undefined)
      .map(edge => edge.orientation!);
    
    if (orientations.length === 0) {
      return { dominantOrientation: 0, orientationVariance: 1, directionality: 0 };
    }
    
    // Calculate circular mean for orientation
    let sinSum = 0, cosSum = 0;
    for (const angle of orientations) {
      const radians = (angle * Math.PI) / 180;
      sinSum += Math.sin(radians);
      cosSum += Math.cos(radians);
    }
    
    const dominantOrientation = (Math.atan2(sinSum, cosSum) * 180) / Math.PI;
    const normalizedDominant = dominantOrientation < 0 ? dominantOrientation + 360 : dominantOrientation;
    
    // Calculate circular variance
    const r = Math.sqrt(sinSum * sinSum + cosSum * cosSum) / orientations.length;
    const orientationVariance = 1 - r;
    
    // Directionality: how much edges align in preferred directions
    const directionality = Math.max(0, 1 - orientationVariance);
    
    return {
      dominantOrientation: normalizedDominant,
      orientationVariance,
      directionality
    };
  }

  /**
   * Analyze morphological characteristics of edges
   */
  private analyzeMorphology(
    edges: Float32Array, 
    width: number, 
    height: number
  ): { structuralComplexity: number; featureDensity: number; edgeCoherence: number } {
    // Structural complexity: based on edge density and distribution
    const totalPixels = width * height;
    const edgeCount = edges.filter(pixel => pixel > 0.1).length;
    const edgeDensity = edgeCount / totalPixels;
    
    // Feature density: number of distinct edge features per unit area
    const featureDensity = this.calculateFeatureDensity(edges, width, height);
    
    // Edge coherence: how well edges form coherent structures
    const edgeCoherence = this.calculateEdgeCoherence(edges, width, height);
    
    // Structural complexity combines multiple factors
    const structuralComplexity = Math.min(1, edgeDensity * 2 + featureDensity * 0.5 + (1 - edgeCoherence) * 0.3);
    
    return {
      structuralComplexity,
      featureDensity,
      edgeCoherence
    };
  }

  /**
   * Calculate feature density using connected component analysis
   */
  private calculateFeatureDensity(edges: Float32Array, width: number, height: number): number {
    const visited = new Array(edges.length).fill(false);
    let featureCount = 0;
    
    for (let i = 0; i < edges.length; i++) {
      if (edges[i] > 0.1 && !visited[i]) {
        // Found a new connected component (feature)
        this.markConnectedComponent(edges, visited, i, width, height);
        featureCount++;
      }
    }
    
    const totalArea = width * height;
    return featureCount / (totalArea / 10000); // Features per 100x100 area
  }

  /**
   * Mark all pixels in a connected component
   */
  private markConnectedComponent(
    edges: Float32Array, 
    visited: boolean[], 
    startIndex: number, 
    width: number, 
    height: number
  ): void {
    const stack = [startIndex];
    
    while (stack.length > 0) {
      const index = stack.pop()!;
      
      if (visited[index] || edges[index] <= 0.1) continue;
      
      visited[index] = true;
      
      const x = index % width;
      const y = Math.floor(index / width);
      
      // Check 8-connected neighbors
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          
          const nx = x + dx;
          const ny = y + dy;
          
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            const neighborIndex = ny * width + nx;
            if (!visited[neighborIndex] && edges[neighborIndex] > 0.1) {
              stack.push(neighborIndex);
            }
          }
        }
      }
    }
  }

  /**
   * Calculate edge coherence (how well edges form coherent structures)
   */
  private calculateEdgeCoherence(edges: Float32Array, width: number, height: number): number {
    let coherentEdges = 0;
    let totalEdges = 0;
    
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const index = y * width + x;
        
        if (edges[index] > 0.1) {
          totalEdges++;
          
          // Check if this edge is part of a coherent structure
          let neighborEdges = 0;
          
          // Check 8-connected neighbors
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const neighborIndex = (y + dy) * width + (x + dx);
              if (edges[neighborIndex] > 0.1) {
                neighborEdges++;
              }
            }
          }
          
          // Edge is coherent if it has at least 2 neighboring edges
          if (neighborEdges >= 2) {
            coherentEdges++;
          }
        }
      }
    }
    
    return totalEdges > 0 ? coherentEdges / totalEdges : 0;
  }
}

// Export singleton instance
export const imageProcessor = RealImageProcessor.getInstance();

// Export convenience functions
export async function loadRealImageData(imageInput: string): Promise<RealImageData> {
  return imageProcessor.loadImageData(imageInput);
}

export async function convertToBase64(imageData: RealImageData, format: 'png' | 'jpeg' = 'png'): Promise<string> {
  return imageProcessor.imageDataToBase64(imageData, format);
}

export async function realCropImage(imageInput: string, x: number, y: number, width: number, height: number): Promise<string> {
  return imageProcessor.cropImage(imageInput, x, y, width, height);
}