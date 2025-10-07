/**
 * ImgBB Image Hosting Service
 * Free service for converting base64 images to public URLs
 */

interface ImgBBResponse {
  data: {
    id: string;
    title: string;
    url_viewer: string;
    url: string;
    display_url: string;
    size: number;
    time: string;
    expiration: string;
    image: {
      filename: string;
      name: string;
      mime: string;
      extension: string;
      url: string;
    };
    thumb: {
      filename: string;
      name: string;
      mime: string;
      extension: string;
      url: string;
    };
    delete_url: string;
  };
  success: boolean;
  status: number;
}

export class ImgBBService {
  private apiKey: string;
  private baseUrl = 'https://api.imgbb.com/1/upload';

  constructor(apiKey?: string) {
    // ImgBB API key for converting base64 to public URLs
    this.apiKey = apiKey || '55ea5a4f61d4094df222abd6003509dd'; // Valid API key
  }

  /**
   * Upload base64 image to ImgBB and get public URL
   */
  async uploadBase64Image(base64DataUrl: string, name?: string): Promise<string> {
    try {
      console.log('[ImgBB] Uploading base64 image...');
      
      // Parse base64 data URL to extract just the base64 part
      const base64Data = base64DataUrl.split(',')[1];
      
      if (!base64Data) {
        throw new Error('Invalid base64 data URL format');
      }
      
      // Create form data
      const formData = new FormData();
      formData.append('key', this.apiKey);
      formData.append('image', base64Data);
      formData.append('name', name || `temp_${Date.now()}`);
      formData.append('expiration', '600'); // 10 minutes expiration
      
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        body: formData
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`ImgBB API error: ${response.status} ${response.statusText} - ${errorText}`);
      }
      
      const result: ImgBBResponse = await response.json();
      
      if (!result.success) {
        throw new Error('ImgBB upload failed');
      }
      
      console.log(`[ImgBB] ✅ Upload successful: ${result.data.url}`);
      
      return result.data.url;
      
    } catch (error) {
      console.error('[ImgBB] ❌ Upload failed:', error);
      throw new Error(`Failed to upload to ImgBB: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
      console.warn('[ImgBB] Public access test failed:', error);
      return false;
    }
  }
}

/**
 * Global instance
 */
export const imgbbService = new ImgBBService();

/**
 * Utility function to convert base64 to public URL via ImgBB
 */
export async function convertBase64ToImgBBUrl(base64DataUrl: string): Promise<string> {
  return await imgbbService.uploadBase64Image(base64DataUrl);
}