/**
 * Test Google Files API with updated key
 */

const fs = require('fs');
const path = require('path');

class GoogleFilesService {
  constructor(apiKey) {
    this.config = {
      apiKey,
      baseUrl: 'https://generativelanguage.googleapis.com'
    };
  }

  parseBase64DataUrl(dataUrl) {
    if (!dataUrl.startsWith('data:')) {
      throw new Error('Invalid data URL format');
    }

    const [header, base64Data] = dataUrl.split(',');
    if (!header || !base64Data) {
      throw new Error('Invalid data URL structure');
    }

    const mimeMatch = header.match(/data:([^;]+)/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const buffer = Buffer.from(base64Data, 'base64');

    console.log(`[GoogleFiles] Parsed base64 data: ${mimeType}, ${buffer.length} bytes`);
    return { mimeType, buffer };
  }

  createMultipartFormData(buffer, mimeType, displayName, boundary) {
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
      ''
    ];

    const header = Buffer.from(parts.join('\r\n'), 'utf8');
    const footer = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');

    return Buffer.concat([header, buffer, footer]);
  }

  async uploadBase64Image(base64DataUrl, displayName = 'test_image') {
    try {
      console.log('[GoogleFiles] Converting base64 data URL to HTTP URL...');
      
      const { mimeType, buffer } = this.parseBase64DataUrl(base64DataUrl);
      const fileName = `${displayName}_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      
      const uploadUrl = `${this.config.baseUrl}/upload/v1beta/files?key=${this.config.apiKey}`;
      
      const boundary = `----formdata-upload-${Date.now()}`;
      const formData = this.createMultipartFormData(buffer, mimeType, fileName, boundary);

      console.log(`[GoogleFiles] Uploading to: ${uploadUrl}`);
      console.log(`[GoogleFiles] Content-Type: multipart/related; boundary=${boundary}`);

      const response = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/related; boundary=${boundary}`,
          'X-Goog-Upload-Protocol': 'multipart',
        },
        body: formData
      });

      console.log(`[GoogleFiles] Response status: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[GoogleFiles] Error response:`, errorText);
        throw new Error(`Google Files API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const result = await response.json();
      console.log(`[GoogleFiles] ✅ Upload successful:`, JSON.stringify(result, null, 2));
      
      return result.file.uri;
      
    } catch (error) {
      console.error('[GoogleFiles] ❌ Upload failed:', error);
      throw error;
    }
  }
}

async function testGoogleFilesAPI() {
  try {
    // Get API key from environment
    const apiKey = process.env.GOOGLE_API_KEY || 'AIzaSyCZiuqJfyXU1wRJCYa60QzRLKTHYTMXxHY';
    console.log(`[Test] Using API key: ${apiKey.substring(0, 10)}...`);
    
    // Load test image
    const imagePath = '/Users/Peter/ghost claude code/Input/resized/hemd-small.jpg';
    console.log(`[Test] Loading image from: ${imagePath}`);
    
    if (!fs.existsSync(imagePath)) {
      throw new Error(`Test image not found: ${imagePath}`);
    }
    
    // Convert to base64
    const imageBuffer = fs.readFileSync(imagePath);
    const base64 = imageBuffer.toString('base64');
    const dataUrl = `data:image/jpeg;base64,${base64}`;
    
    console.log(`[Test] Image size: ${imageBuffer.length} bytes`);
    console.log(`[Test] Base64 size: ${base64.length} characters`);
    
    // Test upload
    const filesService = new GoogleFilesService(apiKey);
    const httpUrl = await filesService.uploadBase64Image(dataUrl, 'hemd_test');
    
    console.log(`[Test] ✅ Success! HTTP URL: ${httpUrl}`);
    
    return httpUrl;
    
  } catch (error) {
    console.error('[Test] ❌ Failed:', error.message);
    throw error;
  }
}

// Run test
testGoogleFilesAPI().catch(console.error);