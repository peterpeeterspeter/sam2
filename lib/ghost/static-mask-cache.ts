/**
 * Static Mask Caching System for Ghost Mannequin Pipeline
 * Bypasses expensive SAM processing by caching and reusing masks
 * Based on 2024 research findings and user requirements
 */

import { createCanvas, Canvas, CanvasRenderingContext2D } from 'canvas';
import { promises as fs } from 'fs';
import { createHash } from 'crypto';
import path from 'path';
import { SAMMemoryManager } from './mask-refinement';

// Cache configuration interface
interface StaticMaskCacheConfig {
  cacheDir: string;
  maxCacheSize: number; // Maximum number of cached masks
  maxCacheAgeDays: number; // Maximum age of cached masks in days
  compressionQuality: number; // JPEG quality for cached masks (0-100)
  enableMemoryOptimization: boolean; // Use memory-optimized canvas operations
  debugLogging: boolean; // Enable debug logging
}

// Cached mask metadata
interface CachedMaskMetadata {
  hash: string;
  created: string;
  lastUsed: string;
  originalSize: { width: number; height: number };
  garmentType: string;
  maskType: 'full' | 'hollow' | 'refined';
  qualityMetrics: {
    symmetry: number;
    edgeRoughness: number;
    confidenceScore: number;
  };
  filePath: string;
  polygonCount: number;
  fileSize: number;
}

// Mask generation parameters for hashing
interface MaskGenerationParams {
  garmentType: string;
  necklineStyle: string;
  sleeveConfiguration: string;
  silhouetteType: string;
  imageSize: { width: number; height: number };
  hollowRegions?: Array<{
    region_type: string;
    keep_hollow: boolean;
  }>;
}

// Default cache configuration
const DEFAULT_CACHE_CONFIG: StaticMaskCacheConfig = {
  cacheDir: path.join(process.cwd(), 'cache', 'static-masks'),
  maxCacheSize: 100, // 100 cached masks
  maxCacheAgeDays: 30, // 30 days
  compressionQuality: 85, // 85% JPEG quality
  enableMemoryOptimization: true,
  debugLogging: true
};

/**
 * Static Mask Cache Manager
 * Provides caching functionality to avoid expensive SAM processing
 */
export class StaticMaskCache {
  private config: StaticMaskCacheConfig;
  private metadataCache: Map<string, CachedMaskMetadata> = new Map();
  private metadataFile: string;

  constructor(config?: Partial<StaticMaskCacheConfig>) {
    this.config = { ...DEFAULT_CACHE_CONFIG, ...config };
    this.metadataFile = path.join(this.config.cacheDir, 'cache-metadata.json');
    this.ensureCacheDirectory();
    this.loadMetadata();
  }

  /**
   * Generate cache key from mask parameters
   */
  generateCacheKey(params: MaskGenerationParams): string {
    const keyData = {
      garmentType: params.garmentType,
      necklineStyle: params.necklineStyle,
      sleeveConfiguration: params.sleeveConfiguration,
      silhouetteType: params.silhouetteType,
      imageSize: params.imageSize,
      hollowRegions: params.hollowRegions || []
    };
    
    const keyString = JSON.stringify(keyData);
    const hash = createHash('sha256').update(keyString).digest('hex');
    
    if (this.config.debugLogging) {
      console.log(`[StaticMaskCache] Generated cache key: ${hash.substring(0, 12)}...`);
    }
    
    return hash;
  }

  /**
   * Check if cached mask exists for parameters
   */
  async hasCachedMask(params: MaskGenerationParams): Promise<boolean> {
    const cacheKey = this.generateCacheKey(params);
    const metadata = this.metadataCache.get(cacheKey);
    
    if (!metadata) return false;
    
    // Check if cache file actually exists
    try {
      await fs.access(metadata.filePath);
      return true;
    } catch {
      // File doesn't exist, remove from metadata
      this.metadataCache.delete(cacheKey);
      await this.saveMetadata();
      return false;
    }
  }

  /**
   * Get cached mask data URL
   */
  async getCachedMask(params: MaskGenerationParams): Promise<{
    maskDataUrl: string;
    metadata: CachedMaskMetadata;
    cacheHit: true;
  } | null> {
    const cacheKey = this.generateCacheKey(params);
    const metadata = this.metadataCache.get(cacheKey);
    
    if (!metadata) return null;
    
    try {
      // Check if file exists
      await fs.access(metadata.filePath);
      
      // Read cached mask file
      const maskBuffer = await fs.readFile(metadata.filePath);
      const maskDataUrl = `data:image/png;base64,${maskBuffer.toString('base64')}`;
      
      // Update last used timestamp
      metadata.lastUsed = new Date().toISOString();
      await this.saveMetadata();
      
      if (this.config.debugLogging) {
        console.log(`[StaticMaskCache] ✅ Cache hit for key: ${cacheKey.substring(0, 12)}...`);
        console.log(`[StaticMaskCache] Mask size: ${(maskBuffer.length / 1024).toFixed(1)}KB`);
      }
      
      return {
        maskDataUrl,
        metadata,
        cacheHit: true
      };
      
    } catch (error) {
      console.warn(`[StaticMaskCache] Failed to read cached mask:`, error);
      
      // Remove invalid cache entry
      this.metadataCache.delete(cacheKey);
      await this.saveMetadata();
      
      return null;
    }
  }

  /**
   * Cache generated mask with metadata
   */
  async cacheMask(
    params: MaskGenerationParams,
    maskDataUrl: string,
    qualityMetrics: {
      symmetry: number;
      edgeRoughness: number;
      confidenceScore: number;
    },
    polygonCount: number = 0
  ): Promise<void> {
    const cacheKey = this.generateCacheKey(params);
    const fileName = `mask_${cacheKey.substring(0, 16)}.png`;
    const filePath = path.join(this.config.cacheDir, fileName);
    
    try {
      // Extract base64 data from data URL
      const base64Data = maskDataUrl.replace(/^data:image\/png;base64,/, '');
      const maskBuffer = Buffer.from(base64Data, 'base64');
      
      // Write mask file with memory optimization
      if (this.config.enableMemoryOptimization) {
        // Register buffer for memory management
        SAMMemoryManager.registerResource(maskBuffer);
      }
      
      await fs.writeFile(filePath, maskBuffer);
      
      // Create metadata entry
      const metadata: CachedMaskMetadata = {
        hash: cacheKey,
        created: new Date().toISOString(),
        lastUsed: new Date().toISOString(),
        originalSize: params.imageSize,
        garmentType: params.garmentType,
        maskType: params.hollowRegions && params.hollowRegions.length > 0 ? 'hollow' : 'full',
        qualityMetrics,
        filePath,
        polygonCount,
        fileSize: maskBuffer.length
      };
      
      // Add to cache
      this.metadataCache.set(cacheKey, metadata);
      
      // Clean up memory
      if (this.config.enableMemoryOptimization) {
        await SAMMemoryManager.cleanupResource(maskBuffer);
      }
      
      // Maintain cache size limit
      await this.maintainCacheSize();
      
      // Save metadata
      await this.saveMetadata();
      
      if (this.config.debugLogging) {
        console.log(`[StaticMaskCache] ✅ Cached mask: ${fileName}`);
        console.log(`[StaticMaskCache] Size: ${(maskBuffer.length / 1024).toFixed(1)}KB`);
        console.log(`[StaticMaskCache] Quality: ${(qualityMetrics.confidenceScore * 100).toFixed(1)}%`);
      }
      
    } catch (error) {
      console.error(`[StaticMaskCache] Failed to cache mask:`, error);
    }
  }

  /**
   * Generate static masks for common garment types
   */
  async generateCommonMasks(): Promise<void> {
    console.log(`[StaticMaskCache] Generating common static masks...`);
    
    const commonConfigurations = [
      // T-shirts
      {
        garmentType: 'top',
        necklineStyle: 'crew',
        sleeveConfiguration: 'short',
        silhouetteType: 'fitted'
      },
      {
        garmentType: 'top',
        necklineStyle: 'v_neck',
        sleeveConfiguration: 'short',
        silhouetteType: 'fitted'
      },
      // Long sleeve shirts
      {
        garmentType: 'top',
        necklineStyle: 'crew',
        sleeveConfiguration: 'long',
        silhouetteType: 'fitted'
      },
      // Dresses
      {
        garmentType: 'dress',
        necklineStyle: 'crew',
        sleeveConfiguration: 'sleeveless',
        silhouetteType: 'a_line'
      },
      // Jackets
      {
        garmentType: 'outerwear',
        necklineStyle: 'lapel',
        sleeveConfiguration: 'long',
        silhouetteType: 'structured'
      }
    ];
    
    let generatedCount = 0;
    
    for (const config of commonConfigurations) {
      try {
        const params: MaskGenerationParams = {
          ...config,
          imageSize: { width: 512, height: 512 },
          hollowRegions: [
            { region_type: 'neckline', keep_hollow: true },
            { region_type: 'sleeves', keep_hollow: config.sleeveConfiguration !== 'sleeveless' }
          ]
        };
        
        // Check if already cached
        if (await this.hasCachedMask(params)) {
          console.log(`[StaticMaskCache] Already cached: ${config.garmentType} ${config.necklineStyle} ${config.sleeveConfiguration}`);
          continue;
        }
        
        // Generate mask using canvas
        const maskDataUrl = await this.generateStaticMask(params);
        
        // Cache the generated mask
        await this.cacheMask(params, maskDataUrl, {
          symmetry: 0.95,
          edgeRoughness: 1.5,
          confidenceScore: 0.9
        }, 4);
        
        generatedCount++;
        console.log(`[StaticMaskCache] Generated: ${config.garmentType} ${config.necklineStyle} ${config.sleeveConfiguration}`);
        
      } catch (error) {
        console.error(`[StaticMaskCache] Failed to generate mask for ${config.garmentType}:`, error);
      }
    }
    
    console.log(`[StaticMaskCache] ✅ Generated ${generatedCount} static masks`);
  }

  /**
   * Generate static mask using canvas (fallback when SAM not available)
   */
  private async generateStaticMask(params: MaskGenerationParams): Promise<string> {
    const { width, height } = params.imageSize;
    let canvas: Canvas | null = null;
    
    try {
      // Create canvas with memory management
      canvas = createCanvas(width, height);
      SAMMemoryManager.registerResource(canvas);
      
      const ctx = canvas.getContext('2d');
      
      // Clear background
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalCompositeOperation = 'source-over';
      
      // Draw base garment shape based on type
      this.drawGarmentShape(ctx, params, width, height);
      
      // Apply hollow regions
      if (params.hollowRegions) {
        this.applyHollowRegions(ctx, params, width, height);
      }
      
      // Convert to data URL
      const buffer = canvas.toBuffer('image/png');
      const dataUrl = `data:image/png;base64,${buffer.toString('base64')}`;
      
      return dataUrl;
      
    } catch (error) {
      console.error(`[StaticMaskCache] Error generating static mask:`, error);
      throw error;
    } finally {
      // Clean up canvas memory
      if (canvas) {
        await SAMMemoryManager.cleanupResource(canvas);
      }
    }
  }

  /**
   * Draw garment shape based on parameters
   */
  private drawGarmentShape(
    ctx: CanvasRenderingContext2D, 
    params: MaskGenerationParams, 
    width: number, 
    height: number
  ): void {
    const centerX = width / 2;
    const centerY = height / 2;
    
    switch (params.garmentType) {
      case 'top':
        this.drawTopShape(ctx, params, centerX, centerY, width, height);
        break;
        
      case 'dress':
        this.drawDressShape(ctx, params, centerX, centerY, width, height);
        break;
        
      case 'outerwear':
        this.drawOuterwearShape(ctx, params, centerX, centerY, width, height);
        break;
        
      default:
        this.drawDefaultShape(ctx, centerX, centerY, width, height);
    }
  }

  /**
   * Draw top/shirt shape
   */
  private drawTopShape(
    ctx: CanvasRenderingContext2D,
    params: MaskGenerationParams,
    centerX: number,
    centerY: number,
    width: number,
    height: number
  ): void {
    ctx.beginPath();
    
    // Shirt silhouette
    const topY = height * 0.15;
    const bottomY = height * 0.85;
    const shoulderWidth = width * 0.45;
    const bodyWidth = width * 0.35;
    
    // Start from left shoulder
    ctx.moveTo(centerX - shoulderWidth, topY + height * 0.1);
    
    // Left sleeve (if applicable)
    if (params.sleeveConfiguration !== 'sleeveless') {
      const sleeveEndY = params.sleeveConfiguration === 'short' ? topY + height * 0.25 : bottomY - height * 0.1;
      ctx.lineTo(centerX - shoulderWidth - width * 0.15, sleeveEndY);
      ctx.lineTo(centerX - shoulderWidth - width * 0.1, sleeveEndY);
    }
    
    // Left side
    ctx.lineTo(centerX - bodyWidth, topY + height * 0.2);
    ctx.lineTo(centerX - bodyWidth, bottomY);
    
    // Bottom
    ctx.lineTo(centerX + bodyWidth, bottomY);
    
    // Right side
    ctx.lineTo(centerX + bodyWidth, topY + height * 0.2);
    
    // Right sleeve (if applicable)
    if (params.sleeveConfiguration !== 'sleeveless') {
      const sleeveEndY = params.sleeveConfiguration === 'short' ? topY + height * 0.25 : bottomY - height * 0.1;
      ctx.lineTo(centerX + shoulderWidth + width * 0.1, sleeveEndY);
      ctx.lineTo(centerX + shoulderWidth + width * 0.15, sleeveEndY);
    }
    
    // Right shoulder
    ctx.lineTo(centerX + shoulderWidth, topY + height * 0.1);
    
    // Neckline
    this.drawNeckline(ctx, params.necklineStyle, centerX, topY, width * 0.15);
    
    ctx.closePath();
    ctx.fill();
  }

  /**
   * Draw dress shape
   */
  private drawDressShape(
    ctx: CanvasRenderingContext2D,
    params: MaskGenerationParams,
    centerX: number,
    centerY: number,
    width: number,
    height: number
  ): void {
    ctx.beginPath();
    
    const topY = height * 0.1;
    const bottomY = height * 0.9;
    const shoulderWidth = width * 0.4;
    const hemWidth = params.silhouetteType === 'a_line' ? width * 0.5 : width * 0.35;
    
    // Start from left shoulder
    ctx.moveTo(centerX - shoulderWidth, topY + height * 0.08);
    
    // Left side (tapered for A-line or straight for fitted)
    if (params.silhouetteType === 'a_line') {
      ctx.lineTo(centerX - shoulderWidth * 0.8, topY + height * 0.3);
      ctx.lineTo(centerX - hemWidth, bottomY);
    } else {
      ctx.lineTo(centerX - shoulderWidth * 0.7, bottomY);
    }
    
    // Bottom hem
    ctx.lineTo(centerX + (params.silhouetteType === 'a_line' ? hemWidth : shoulderWidth * 0.7), bottomY);
    
    // Right side
    if (params.silhouetteType === 'a_line') {
      ctx.lineTo(centerX + shoulderWidth * 0.8, topY + height * 0.3);
    }
    ctx.lineTo(centerX + shoulderWidth, topY + height * 0.08);
    
    // Neckline
    this.drawNeckline(ctx, params.necklineStyle, centerX, topY, width * 0.12);
    
    ctx.closePath();
    ctx.fill();
  }

  /**
   * Draw outerwear shape
   */
  private drawOuterwearShape(
    ctx: CanvasRenderingContext2D,
    params: MaskGenerationParams,
    centerX: number,
    centerY: number,
    width: number,
    height: number
  ): void {
    // Similar to top but wider and with lapels
    const topY = height * 0.12;
    const bottomY = height * 0.88;
    const shoulderWidth = width * 0.5;
    const bodyWidth = width * 0.4;
    
    ctx.beginPath();
    ctx.moveTo(centerX - shoulderWidth, topY + height * 0.12);
    
    // Left sleeve
    ctx.lineTo(centerX - shoulderWidth - width * 0.12, bottomY - height * 0.08);
    ctx.lineTo(centerX - shoulderWidth - width * 0.08, bottomY - height * 0.08);
    
    // Left body
    ctx.lineTo(centerX - bodyWidth, topY + height * 0.25);
    ctx.lineTo(centerX - bodyWidth, bottomY);
    
    // Bottom
    ctx.lineTo(centerX + bodyWidth, bottomY);
    
    // Right body
    ctx.lineTo(centerX + bodyWidth, topY + height * 0.25);
    
    // Right sleeve
    ctx.lineTo(centerX + shoulderWidth + width * 0.08, bottomY - height * 0.08);
    ctx.lineTo(centerX + shoulderWidth + width * 0.12, bottomY - height * 0.08);
    
    // Right shoulder
    ctx.lineTo(centerX + shoulderWidth, topY + height * 0.12);
    
    // Lapel neckline
    ctx.lineTo(centerX + width * 0.08, topY + height * 0.15);
    ctx.lineTo(centerX, topY + height * 0.25);
    ctx.lineTo(centerX - width * 0.08, topY + height * 0.15);
    
    ctx.closePath();
    ctx.fill();
  }

  /**
   * Draw default shape
   */
  private drawDefaultShape(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    width: number,
    height: number
  ): void {
    // Simple rectangle with rounded corners
    const rectWidth = width * 0.6;
    const rectHeight = height * 0.7;
    const x = centerX - rectWidth / 2;
    const y = centerY - rectHeight / 2;
    const radius = 20;
    
    ctx.beginPath();
    ctx.roundRect(x, y, rectWidth, rectHeight, radius);
    ctx.fill();
  }

  /**
   * Draw neckline based on style
   */
  private drawNeckline(
    ctx: CanvasRenderingContext2D,
    necklineStyle: string,
    centerX: number,
    topY: number,
    neckWidth: number
  ): void {
    switch (necklineStyle) {
      case 'v_neck':
        ctx.lineTo(centerX + neckWidth * 0.6, topY);
        ctx.lineTo(centerX, topY + neckWidth * 0.8);
        ctx.lineTo(centerX - neckWidth * 0.6, topY);
        break;
        
      case 'scoop':
        ctx.arc(centerX, topY + neckWidth * 0.3, neckWidth * 0.6, Math.PI, 0, false);
        break;
        
      case 'boat':
        ctx.lineTo(centerX + neckWidth, topY);
        ctx.lineTo(centerX - neckWidth, topY);
        break;
        
      case 'lapel':
        ctx.lineTo(centerX + neckWidth * 0.5, topY);
        ctx.lineTo(centerX + neckWidth * 0.3, topY + neckWidth * 0.6);
        ctx.lineTo(centerX, topY + neckWidth * 0.8);
        ctx.lineTo(centerX - neckWidth * 0.3, topY + neckWidth * 0.6);
        ctx.lineTo(centerX - neckWidth * 0.5, topY);
        break;
        
      default: // crew neck
        ctx.arc(centerX, topY + neckWidth * 0.2, neckWidth * 0.5, Math.PI, 0, false);
        break;
    }
  }

  /**
   * Apply hollow regions to mask
   */
  private applyHollowRegions(
    ctx: CanvasRenderingContext2D,
    params: MaskGenerationParams,
    width: number,
    height: number
  ): void {
    if (!params.hollowRegions) return;
    
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000000';
    
    for (const region of params.hollowRegions) {
      if (!region.keep_hollow) continue;
      
      switch (region.region_type) {
        case 'neckline':
          this.cutNeckHole(ctx, params.necklineStyle, width / 2, height * 0.15, width);
          break;
          
        case 'sleeves':
          if (params.sleeveConfiguration !== 'sleeveless') {
            this.cutSleeveHoles(ctx, params.sleeveConfiguration, width, height);
          }
          break;
          
        case 'armholes':
          this.cutArmholes(ctx, width, height);
          break;
      }
    }
    
    ctx.globalCompositeOperation = 'source-over';
  }

  /**
   * Cut neck hole
   */
  private cutNeckHole(
    ctx: CanvasRenderingContext2D,
    necklineStyle: string,
    centerX: number,
    centerY: number,
    width: number
  ): void {
    const neckSize = width * 0.08;
    
    switch (necklineStyle) {
      case 'v_neck':
        ctx.beginPath();
        ctx.moveTo(centerX - neckSize * 0.8, centerY);
        ctx.lineTo(centerX, centerY + neckSize * 1.2);
        ctx.lineTo(centerX + neckSize * 0.8, centerY);
        ctx.closePath();
        ctx.fill();
        break;
        
      case 'scoop':
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + neckSize * 0.3, neckSize * 0.9, neckSize * 0.6, 0, 0, 2 * Math.PI);
        ctx.fill();
        break;
        
      default:
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, neckSize, neckSize * 0.7, 0, 0, 2 * Math.PI);
        ctx.fill();
        break;
    }
  }

  /**
   * Cut sleeve holes
   */
  private cutSleeveHoles(
    ctx: CanvasRenderingContext2D,
    sleeveConfig: string,
    width: number,
    height: number
  ): void {
    const centerY = sleeveConfig === 'short' ? height * 0.3 : height * 0.75;
    const holeSize = width * 0.04;
    
    // Left sleeve hole
    ctx.beginPath();
    ctx.ellipse(width * 0.15, centerY, holeSize, holeSize * 1.5, 0, 0, 2 * Math.PI);
    ctx.fill();
    
    // Right sleeve hole
    ctx.beginPath();
    ctx.ellipse(width * 0.85, centerY, holeSize, holeSize * 1.5, 0, 0, 2 * Math.PI);
    ctx.fill();
  }

  /**
   * Cut armholes
   */
  private cutArmholes(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const armholeSize = width * 0.06;
    const armholeY = height * 0.25;
    
    // Left armhole
    ctx.beginPath();
    ctx.ellipse(width * 0.22, armholeY, armholeSize, armholeSize * 1.2, 0, 0, 2 * Math.PI);
    ctx.fill();
    
    // Right armhole
    ctx.beginPath();
    ctx.ellipse(width * 0.78, armholeY, armholeSize, armholeSize * 1.2, 0, 0, 2 * Math.PI);
    ctx.fill();
  }

  /**
   * Maintain cache size within limits
   */
  private async maintainCacheSize(): Promise<void> {
    if (this.metadataCache.size <= this.config.maxCacheSize) return;
    
    // Sort by last used date (oldest first)
    const entries = Array.from(this.metadataCache.entries())
      .sort(([, a], [, b]) => new Date(a.lastUsed).getTime() - new Date(b.lastUsed).getTime());
    
    const toRemove = entries.slice(0, entries.length - this.config.maxCacheSize);
    
    for (const [key, metadata] of toRemove) {
      try {
        await fs.unlink(metadata.filePath);
        this.metadataCache.delete(key);
        
        if (this.config.debugLogging) {
          console.log(`[StaticMaskCache] Removed old cache entry: ${key.substring(0, 12)}...`);
        }
      } catch (error) {
        console.warn(`[StaticMaskCache] Failed to remove cache file: ${metadata.filePath}`);
        this.metadataCache.delete(key); // Remove from memory anyway
      }
    }
  }

  /**
   * Clean expired cache entries
   */
  async cleanExpiredEntries(): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.config.maxCacheAgeDays);
    
    let removedCount = 0;
    
    for (const [key, metadata] of this.metadataCache.entries()) {
      const createdDate = new Date(metadata.created);
      if (createdDate < cutoffDate) {
        try {
          await fs.unlink(metadata.filePath);
          this.metadataCache.delete(key);
          removedCount++;
        } catch (error) {
          console.warn(`[StaticMaskCache] Failed to remove expired cache file: ${metadata.filePath}`);
          this.metadataCache.delete(key); // Remove from memory anyway
        }
      }
    }
    
    if (removedCount > 0) {
      await this.saveMetadata();
      console.log(`[StaticMaskCache] Removed ${removedCount} expired cache entries`);
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    totalEntries: number;
    totalSizeMB: number;
    averageConfidence: number;
    oldestEntry: string;
    newestEntry: string;
    hitRate?: number;
  } {
    const entries = Array.from(this.metadataCache.values());
    
    if (entries.length === 0) {
      return {
        totalEntries: 0,
        totalSizeMB: 0,
        averageConfidence: 0,
        oldestEntry: 'None',
        newestEntry: 'None'
      };
    }
    
    const totalSize = entries.reduce((sum, entry) => sum + entry.fileSize, 0);
    const averageConfidence = entries.reduce((sum, entry) => sum + entry.qualityMetrics.confidenceScore, 0) / entries.length;
    
    const sortedByDate = entries.sort((a, b) => new Date(a.created).getTime() - new Date(b.created).getTime());
    
    return {
      totalEntries: entries.length,
      totalSizeMB: Math.round(totalSize / 1024 / 1024 * 100) / 100,
      averageConfidence: Math.round(averageConfidence * 1000) / 1000,
      oldestEntry: sortedByDate[0].created,
      newestEntry: sortedByDate[sortedByDate.length - 1].created
    };
  }

  /**
   * Clear all cache
   */
  async clearCache(): Promise<void> {
    console.log(`[StaticMaskCache] Clearing all cache entries...`);
    
    let removedCount = 0;
    for (const [key, metadata] of this.metadataCache.entries()) {
      try {
        await fs.unlink(metadata.filePath);
        removedCount++;
      } catch (error) {
        console.warn(`[StaticMaskCache] Failed to remove cache file: ${metadata.filePath}`);
      }
    }
    
    this.metadataCache.clear();
    await this.saveMetadata();
    
    console.log(`[StaticMaskCache] ✅ Cleared ${removedCount} cache entries`);
  }

  /**
   * Ensure cache directory exists
   */
  private async ensureCacheDirectory(): Promise<void> {
    try {
      await fs.mkdir(this.config.cacheDir, { recursive: true });
    } catch (error) {
      console.error(`[StaticMaskCache] Failed to create cache directory: ${this.config.cacheDir}`, error);
      throw error;
    }
  }

  /**
   * Load metadata from file
   */
  private async loadMetadata(): Promise<void> {
    try {
      const metadataContent = await fs.readFile(this.metadataFile, 'utf-8');
      const metadata = JSON.parse(metadataContent);
      
      this.metadataCache.clear();
      for (const [key, value] of Object.entries(metadata)) {
        this.metadataCache.set(key, value as CachedMaskMetadata);
      }
      
      if (this.config.debugLogging) {
        console.log(`[StaticMaskCache] Loaded ${this.metadataCache.size} cache entries`);
      }
    } catch (error) {
      // File doesn't exist or is corrupted, start with empty cache
      if (this.config.debugLogging) {
        console.log(`[StaticMaskCache] Starting with empty cache (${error instanceof Error ? error.message : 'unknown error'})`);
      }
    }
  }

  /**
   * Save metadata to file
   */
  private async saveMetadata(): Promise<void> {
    try {
      const metadata = Object.fromEntries(this.metadataCache.entries());
      await fs.writeFile(this.metadataFile, JSON.stringify(metadata, null, 2));
    } catch (error) {
      console.error(`[StaticMaskCache] Failed to save metadata:`, error);
    }
  }
}

/**
 * Global cache instance
 */
export const globalMaskCache = new StaticMaskCache();

/**
 * Convenience function to get or generate cached mask
 */
export async function getCachedMask(params: MaskGenerationParams): Promise<{
  maskDataUrl: string;
  fromCache: boolean;
  metadata?: CachedMaskMetadata;
}> {
  // Try to get from cache first
  const cached = await globalMaskCache.getCachedMask(params);
  if (cached) {
    return {
      maskDataUrl: cached.maskDataUrl,
      fromCache: true,
      metadata: cached.metadata
    };
  }
  
  // Generate new mask (this would typically call SAM, but we'll use static generation)
  const maskDataUrl = await globalMaskCache['generateStaticMask'](params);
  
  // Cache the generated mask
  await globalMaskCache.cacheMask(params, maskDataUrl, {
    symmetry: 0.9,
    edgeRoughness: 2.0,
    confidenceScore: 0.85
  }, 4);
  
  return {
    maskDataUrl,
    fromCache: false
  };
}

// Export types
export type { 
  StaticMaskCacheConfig, 
  CachedMaskMetadata, 
  MaskGenerationParams 
};