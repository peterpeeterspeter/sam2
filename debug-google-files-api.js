/**
 * Debug Google Files API - check if URLs are publicly accessible
 */

const fs = require('fs');

class GoogleFilesService {
  constructor(apiKey) {
    this.config = {
      apiKey,
      baseUrl: 'https://generativelanguage.googleapis.com'
    };
  }

  parseBase64DataUrl(dataUrl) {
    const [header, base64Data] = dataUrl.split(',');
    const mimeMatch = header.match(/data:([^;]+)/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const buffer = Buffer.from(base64Data, 'base64');
    return { mimeType, buffer };
  }

  createMultipartFormData(buffer, mimeType, displayName, boundary) {
    const metadata = JSON.stringify({
      file: { displayName: displayName }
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
      console.log('[GoogleFiles] Uploading base64 image...');
      
      const { mimeType, buffer } = this.parseBase64DataUrl(base64DataUrl);
      const fileName = `${displayName}_${Date.now()}`;
      
      const uploadUrl = `${this.config.baseUrl}/upload/v1beta/files?key=${this.config.apiKey}`;
      const boundary = `----formdata-upload-${Date.now()}`;
      const formData = this.createMultipartFormData(buffer, mimeType, fileName, boundary);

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
        throw new Error(`Google Files API error: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      console.log('[GoogleFiles] Upload successful:', result.file.uri);
      
      return result.file.uri;
      
    } catch (error) {
      console.error('[GoogleFiles] Upload failed:', error);
      throw error;
    }
  }
}

async function testPublicAccess() {
  try {
    console.log('🧪 Testing Google Files API public access...\n');
    
    // Upload a test image
    const imagePath = '/Users/Peter/ghost claude code/Input/resized/hemd-small.jpg';
    const imageBuffer = fs.readFileSync(imagePath);
    const base64 = imageBuffer.toString('base64');
    const dataUrl = `data:image/jpeg;base64,${base64}`;
    
    const apiKey = process.env.GOOGLE_API_KEY || 'AIzaSyCZiuqJfyXU1wRJCYa60QzRLKTHYTMXxHY';
    const filesService = new GoogleFilesService(apiKey);
    
    const httpUrl = await filesService.uploadBase64Image(dataUrl, 'test_public_access');
    
    console.log(`✅ Uploaded to: ${httpUrl}\n`);
    
    // Test 1: Direct fetch without auth
    console.log('🧪 Test 1: Fetching without authentication...');
    try {
      const directResponse = await fetch(httpUrl);
      console.log(`   Status: ${directResponse.status} ${directResponse.statusText}`);
      
      if (directResponse.ok) {
        console.log('   ✅ Public access works!');
      } else {
        console.log('   ❌ Public access failed - requires authentication');
      }
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}`);
    }
    
    // Test 2: Fetch with API key in header
    console.log('\n🧪 Test 2: Fetching with API key in header...');
    try {
      const authResponse = await fetch(httpUrl, {
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });
      console.log(`   Status: ${authResponse.status} ${authResponse.statusText}`);
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}`);
    }
    
    // Test 3: Fetch with API key as query parameter
    console.log('\n🧪 Test 3: Fetching with API key as query parameter...');
    try {
      const queryResponse = await fetch(`${httpUrl}?key=${apiKey}`);
      console.log(`   Status: ${queryResponse.status} ${queryResponse.statusText}`);
      
      if (queryResponse.ok) {
        console.log('   ✅ Access with API key works!');
        console.log(`   📄 Content-Type: ${queryResponse.headers.get('content-type')}`);
        console.log(`   📏 Content-Length: ${queryResponse.headers.get('content-length')}`);
      }
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}`);
    }
    
    console.log('\n🔍 ANALYSIS:');
    console.log('   Google Files API URLs require authentication');
    console.log('   Replicate cannot access these URLs directly');
    console.log('   We need an alternative approach for public URLs');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testPublicAccess();