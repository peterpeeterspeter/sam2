/**
 * Fallback Storage Utilities
 * Handles persistence of fallback images to ensure URL strings are always returned
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { resolveBaseUrl, assertAllowedUrl, parseDataUrl, extFromMime } from './url-security';

/**
 * Generate a transparent placeholder image as base64 data URL
 */
export function generateTransparentPlaceholder(width: number = 512, height: number = 512): string {
  // Create a simple 1x1 transparent PNG and scale it conceptually
  const transparentPixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQIHWNgAAIAAAUAAY27m/MAAAAASUVORK5CYII=';
  return `data:image/png;base64,${transparentPixel}`;
}

/**
 * Generate a simple gradient ghost mannequin fallback image
 */
export function generateGhostMannequinFallback(garmentType: string = 'top'): string {
  // Create a simple ghost mannequin representation
  // This would be enhanced with actual image generation in production
  const fallbackImageBase64 = `
iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAYAAAD0eNT6AAAABHNCSVQICAgIfAhkiAAAAAlwSFlzAAAO
xAAADsQBlSsOGwAAABl0RVh0U29mdHdhcmUAd3d3Lmlua3NjYXBlLm9yZ5vuPBoAAA4xSURBVHic7d1B
bttIFITh6v//6OzGCwexAUPz6lXVj/q+lRMbsIHq7lckSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIk
SZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIkSZIk
`.replace(/\s/g, '');
  
  return `data:image/png;base64,${fallbackImageBase64}`;
}

/**
 * Persist a data URL to a temporary file and return a file URL
 * In production, this would upload to cloud storage (S3, etc.)
 */
export async function persistDataUrlToStorage(dataUrl: string, sessionId?: string, req?: Request): Promise<string> {
  try {
    if (!dataUrl.startsWith('data:image/')) {
      throw new Error('Invalid data URL format');
    }
    
    // Parse data URL with proper MIME detection
    const { mime, data } = parseDataUrl(dataUrl);
    
    // Generate unique filename with random suffix to prevent collisions
    const timestamp = Date.now();
    const randomSuffix = crypto.randomBytes(4).toString('hex');
    const hash = crypto.createHash('md5').update(data).digest('hex').substring(0, 8);
    const extension = extFromMime(mime);
    const filename = `fallback-${sessionId || 'session'}-${timestamp}-${randomSuffix}-${hash}.${extension}`;
    
    // Create fallback directory if it doesn't exist
    const fallbackDir = path.join(process.cwd(), 'public', 'fallback');
    if (!fs.existsSync(fallbackDir)) {
      fs.mkdirSync(fallbackDir, { recursive: true });
    }
    
    // Write file with proper MIME-based extension
    const filePath = path.join(fallbackDir, filename);
    fs.writeFileSync(filePath, data);
    
    // Return canonical URL using secure base URL resolver
    const baseUrl = resolveBaseUrl(req);
    const publicUrl = `${baseUrl}/fallback/${filename}`;
    
    console.log(`[FallbackStorage] Persisted fallback image: ${publicUrl} (${data.length} bytes, ${mime})`);
    
    return publicUrl;
    
  } catch (error) {
    console.error('[FallbackStorage] Failed to persist data URL:', error);
    throw new Error(`Fallback storage failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Convert any fallback object to a valid URL string with security validation
 * This ensures the pipeline always returns URLs for image generation
 */
export async function ensureFallbackUrl(result: any, sessionId?: string, req?: Request): Promise<string> {
  // If it's already a valid URL, validate and return
  if (typeof result === 'string') {
    if (result.startsWith('http')) {
      return assertAllowedUrl(result);
    }
    if (result.startsWith('/')) {
      // Convert relative URL to full URL
      const baseUrl = resolveBaseUrl(req);
      return assertAllowedUrl(`${baseUrl}${result}`);
    }
    if (result.startsWith('data:image/')) {
      return await persistDataUrlToStorage(result, sessionId, req);
    }
  }
  
  // If it's an object with a URL property
  if (result && typeof result === 'object') {
    if (typeof result.url === 'string' && result.url.startsWith('http')) {
      return assertAllowedUrl(result.url);
    }
    if (typeof result.dataUrl === 'string' && result.dataUrl.startsWith('data:image/')) {
      return await persistDataUrlToStorage(result.dataUrl, sessionId, req);
    }
    if (typeof result.imageUrl === 'string') {
      if (result.imageUrl.startsWith('http')) {
        return assertAllowedUrl(result.imageUrl);
      }
      if (result.imageUrl.startsWith('/')) {
        const baseUrl = resolveBaseUrl(req);
        return assertAllowedUrl(`${baseUrl}${result.imageUrl}`);
      }
      if (result.imageUrl.startsWith('data:image/')) {
        return await persistDataUrlToStorage(result.imageUrl, sessionId, req);
      }
    }
  }
  
  // Generate fallback placeholder and persist it
  console.log('[FallbackStorage] No valid URL found, generating placeholder');
  const placeholderDataUrl = generateGhostMannequinFallback();
  return await persistDataUrlToStorage(placeholderDataUrl, sessionId, req);
}

/**
 * Clean up old fallback files (call periodically)
 */
export function cleanupOldFallbacks(maxAgeMs: number = 24 * 60 * 60 * 1000): number {
  try {
    const fallbackDir = path.join(process.cwd(), 'public', 'fallback');
    if (!fs.existsSync(fallbackDir)) {
      return 0;
    }
    
    const files = fs.readdirSync(fallbackDir);
    const now = Date.now();
    let cleanedCount = 0;
    
    for (const file of files) {
      const filePath = path.join(fallbackDir, file);
      const stats = fs.statSync(filePath);
      
      if (now - stats.mtimeMs > maxAgeMs) {
        fs.unlinkSync(filePath);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      console.log(`[FallbackStorage] Cleaned up ${cleanedCount} old fallback files`);
    }
    
    return cleanedCount;
    
  } catch (error) {
    console.error('[FallbackStorage] Cleanup failed:', error);
    return 0;
  }
}