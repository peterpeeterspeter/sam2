/**
 * Google AI Studio Files API Service
 * Temporary image upload service for converting base64 to HTTP URLs
 */

// Simple error class for standalone testing
class GhostPipelineError extends Error {
  constructor(message: string, public code: string, public stage?: string, public originalError?: Error) {
    super(message);
    this.name = 'GhostPipelineError';
  }
}

interface GoogleFilesConfig {
  apiKey: string;
  baseUrl?: string;
}

interface UploadedFile {
  name: string;
  uri: string;
  state: 'PROCESSING' | 'ACTIVE' | 'FAILED';
  mimeType: string;
  sizeBytes: string;
  createTime: string;
  updateTime: string;
  expirationTime?: string;
}

interface UploadResponse {
  file: UploadedFile;
}

export class GoogleFilesService {
  private config: GoogleFilesConfig;

  constructor(config: GoogleFilesConfig) {
    this.config = {
      baseUrl: 'https://generativelanguage.googleapis.com',
      ...config
    };
  }

  /**
   * Convert base64 data URL to a publicly accessible HTTP URL
   */
  async uploadBase64Image(base64DataUrl: string, displayName?: string): Promise<string> {
    try {
      console.log('[GoogleFiles] Converting base64 data URL to HTTP URL...');
      
      // Parse base64 data URL
      const { mimeType, buffer } = this.parseBase64DataUrl(base64DataUrl);
      
      // Generate unique file name
      const fileName = displayName || `temp_image_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      
      // Upload file to Google AI Studio
      const uploadResult = await this.uploadFile(buffer, mimeType, fileName);
      
      console.log(`[GoogleFiles] ✅ File uploaded successfully: ${uploadResult.file.uri}`);
      console.log(`[GoogleFiles] File state: ${uploadResult.file.state}, size: ${uploadResult.file.sizeBytes} bytes`);
      
      // Wait for file to be active if it's still processing
      if (uploadResult.file.state === 'PROCESSING') {
        await this.waitForFileActive(uploadResult.file.name);
      }
      
      return uploadResult.file.uri;
      
    } catch (error) {
      console.error('[GoogleFiles] ❌ Failed to upload base64 image:', error);
      throw new GhostPipelineError(
        `Failed to upload image to Google Files API: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GOOGLE_FILES_UPLOAD_FAILED',
        'person_detection',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Parse base64 data URL into mime type and buffer
   */
  private parseBase64DataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } {
    if (!dataUrl.startsWith('data:')) {
      throw new Error('Invalid data URL format');
    }

    const [header, base64Data] = dataUrl.split(',');
    if (!header || !base64Data) {
      throw new Error('Invalid data URL structure');
    }

    // Extract MIME type from header (e.g., "data:image/jpeg;base64")
    const mimeMatch = header.match(/data:([^;]+)/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

    // Convert base64 to buffer
    const buffer = Buffer.from(base64Data, 'base64');

    console.log(`[GoogleFiles] Parsed base64 data: ${mimeType}, ${buffer.length} bytes`);
    
    return { mimeType, buffer };
  }

  /**
   * Upload file buffer to Google AI Studio Files API
   */
  private async uploadFile(buffer: Buffer, mimeType: string, displayName: string): Promise<UploadResponse> {
    const uploadUrl = `${this.config.baseUrl}/upload/v1beta/files?key=${this.config.apiKey}`;
    
    // Create multipart form data
    const boundary = `----formdata-upload-${Date.now()}`;
    const formData = this.createMultipartFormData(buffer, mimeType, displayName, boundary);

    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
        'X-Goog-Upload-Protocol': 'multipart',
      },
      body: formData
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Files API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const result = await response.json() as UploadResponse;
    return result;
  }

  /**
   * Create multipart form data for file upload
   */
  private createMultipartFormData(buffer: Buffer, mimeType: string, displayName: string, boundary: string): Buffer {
    const metadata = JSON.stringify({
      file: {
        displayName: displayName
      }
    });

    const parts = [
      `--${boundary}`,
      'Content-Type: application/json; charset=utf-8',
      '',
      metadata,
      '',
      `--${boundary}`,
      `Content-Type: ${mimeType}`,
      '',
      '' // Empty line before binary data
    ];

    const header = Buffer.from(parts.join('\r\n'), 'utf8');
    const footer = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');

    return Buffer.concat([header, buffer, footer]);
  }

  /**
   * Wait for uploaded file to become active
   */
  private async waitForFileActive(fileName: string, maxWaitMs: number = 30000): Promise<void> {
    const startTime = Date.now();
    const pollInterval = 1000; // 1 second

    console.log(`[GoogleFiles] Waiting for file to become active: ${fileName}`);

    while (Date.now() - startTime < maxWaitMs) {
      try {
        const fileInfo = await this.getFileInfo(fileName);
        
        if (fileInfo.state === 'ACTIVE') {
          console.log(`[GoogleFiles] ✅ File is now active: ${fileName}`);
          return;
        }
        
        if (fileInfo.state === 'FAILED') {
          throw new Error(`File processing failed: ${fileName}`);
        }
        
        // Still processing, wait and try again
        await new Promise(resolve => setTimeout(resolve, pollInterval));
        
      } catch (error) {
        console.warn(`[GoogleFiles] Error checking file status: ${error}`);
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      }
    }
    
    throw new Error(`File did not become active within ${maxWaitMs}ms: ${fileName}`);
  }

  /**
   * Get file information
   */
  private async getFileInfo(fileName: string): Promise<UploadedFile> {
    const response = await fetch(`${this.config.baseUrl}/v1beta/${fileName}?key=${this.config.apiKey}`, {
      method: 'GET'
    });

    if (!response.ok) {
      throw new Error(`Failed to get file info: ${response.status} ${response.statusText}`);
    }

    return await response.json() as UploadedFile;
  }

  /**
   * Delete uploaded file to clean up temporary files
   */
  async deleteFile(fileName: string): Promise<void> {
    try {
      console.log(`[GoogleFiles] Deleting temporary file: ${fileName}`);
      
      const response = await fetch(`${this.config.baseUrl}/v1beta/${fileName}?key=${this.config.apiKey}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        console.warn(`[GoogleFiles] Failed to delete file: ${response.status} ${response.statusText}`);
        return;
      }

      console.log(`[GoogleFiles] ✅ File deleted successfully: ${fileName}`);
      
    } catch (error) {
      console.warn(`[GoogleFiles] Error deleting file ${fileName}:`, error);
    }
  }

  /**
   * List uploaded files (for cleanup/debugging)
   */
  async listFiles(): Promise<UploadedFile[]> {
    try {
      const response = await fetch(`${this.config.baseUrl}/v1beta/files?key=${this.config.apiKey}`, {
        method: 'GET'
      });

      if (!response.ok) {
        throw new Error(`Failed to list files: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      return result.files || [];
      
    } catch (error) {
      console.error('[GoogleFiles] Error listing files:', error);
      return [];
    }
  }
}

/**
 * Create configured Google Files service instance
 */
export function createGoogleFilesService(apiKey?: string): GoogleFilesService {
  const key = apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  
  if (!key) {
    throw new GhostPipelineError(
      'Google API key not found. Set GOOGLE_API_KEY or GEMINI_API_KEY environment variable.',
      'MISSING_GOOGLE_API_KEY',
      'person_detection'
    );
  }
  
  return new GoogleFilesService({ apiKey: key });
}

/**
 * Utility function to convert base64 to HTTP URL
 */
export async function convertBase64ToHttpUrl(base64DataUrl: string): Promise<string> {
  const filesService = createGoogleFilesService();
  return await filesService.uploadBase64Image(base64DataUrl);
}

/**
 * Extract file name from Google Files URI for cleanup
 */
export function extractFileNameFromUri(uri: string): string | null {
  // URI format: https://generativelanguage.googleapis.com/v1beta/files/abc123
  const match = uri.match(/\/files\/([^/?]+)/);
  return match ? `files/${match[1]}` : null;
}