/**
 * Temporary Image Service
 * Creates publicly accessible URLs from base64 images
 */

interface TempImageResponse {
  success: boolean;
  url: string;
  id: string;
  expiresIn: string;
}

export class TempImageService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = process.env.NODE_ENV === 'development' 
      ? 'http://localhost:3000'
      : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  }

  /**
   * Convert base64 data URL to publicly accessible HTTP URL
   */
  async createPublicUrl(base64DataUrl: string): Promise<string> {
    try {
      console.log('[TempImage] Creating public URL for base64 image...');
      
      const response = await fetch(`${this.baseUrl}/api/temp-image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          base64DataUrl
        })
      });

      if (!response.ok) {
        throw new Error(`Temp image API error: ${response.status} ${response.statusText}`);
      }

      const result: TempImageResponse = await response.json();
      
      if (!result.success) {
        throw new Error('Failed to create temporary image URL');
      }

      console.log(`[TempImage] ✅ Created public URL: ${result.url}`);
      
      return result.url;
      
    } catch (error) {
      console.error('[TempImage] ❌ Failed to create public URL:', error);
      throw new Error(`Failed to create public URL: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Test if a URL is publicly accessible
   */
  async testPublicAccess(url: string): Promise<boolean> {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      return response.ok;
    } catch (error) {
      console.warn('[TempImage] Public access test failed:', error);
      return false;
    }
  }
}

/**
 * Global instance
 */
export const tempImageService = new TempImageService();

/**
 * Utility function to convert base64 to public URL
 */
export async function convertBase64ToPublicUrl(base64DataUrl: string): Promise<string> {
  return await tempImageService.createPublicUrl(base64DataUrl);
}