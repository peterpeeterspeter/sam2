/**
 * Test complete Grounding DINO integration with base64 to HTTP conversion
 */

const fs = require('fs');

// Simple error class
class GhostPipelineError extends Error {
  constructor(message, code, stage, originalError) {
    super(message);
    this.name = 'GhostPipelineError';
    this.code = code;
    this.stage = stage;
    this.originalError = originalError;
  }
}

class GoogleFilesService {
  constructor(config) {
    this.config = {
      baseUrl: 'https://generativelanguage.googleapis.com',
      ...config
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

  async uploadBase64Image(base64DataUrl, displayName = 'temp_image') {
    try {
      console.log('[GoogleFiles] Converting base64 data URL to HTTP URL...');
      
      const { mimeType, buffer } = this.parseBase64DataUrl(base64DataUrl);
      const fileName = `${displayName}_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      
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
        throw new Error(`Google Files API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const result = await response.json();
      console.log(`[GoogleFiles] ✅ File uploaded successfully: ${result.file.uri}`);
      
      return result.file.uri;
      
    } catch (error) {
      console.error('[GoogleFiles] ❌ Failed to upload base64 image:', error);
      throw new GhostPipelineError(
        `Failed to upload image to Google Files API: ${error.message}`,
        'GOOGLE_FILES_UPLOAD_FAILED',
        'person_detection',
        error
      );
    }
  }
}

class ReplicateService {
  constructor(config) {
    this.config = {
      baseUrl: 'https://api.replicate.com/v1',
      ...config
    };
  }

  async prepareImageForGroundingDino(imageUrl) {
    if (imageUrl.startsWith('data:')) {
      console.log('[Replicate] ⚠️  Base64 data URL detected - attempting conversion to HTTP URL');
      
      try {
        const googleFiles = new GoogleFilesService({ 
          apiKey: process.env.GOOGLE_API_KEY || 'AIzaSyCZiuqJfyXU1wRJCYa60QzRLKTHYTMXxHY'
        });
        
        const httpUrl = await googleFiles.uploadBase64Image(imageUrl, 'grounding_dino_temp');
        console.log('[Replicate] ✅ Base64 converted to HTTP URL successfully');
        
        return { 
          url: httpUrl, 
          tempFileName: 'grounding_dino_temp'
        };
        
      } catch (conversionError) {
        console.log('[Replicate] ❌ Base64 to HTTP conversion failed:', conversionError);
        console.log('[Replicate] 🔄 Triggering fallback to analytical polygon generation');
        
        throw new GhostPipelineError(
          'Grounding DINO does not support base64 data URLs and conversion failed. Falling back to analytical polygon generation.',
          'BASE64_NOT_SUPPORTED',
          'person_detection'
        );
      }
    }
    
    return { url: imageUrl };
  }

  async runGroundingDino(input) {
    let tempFileName;
    
    try {
      console.log(`[Replicate] Running Grounding DINO with query: "${input.query}"`);
      
      const { url: preparedImageUrl, tempFileName: fileName } = await this.prepareImageForGroundingDino(input.image);
      tempFileName = fileName;
      
      const response = await fetch(`${this.config.baseUrl}/predictions`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${this.config.apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          version: 'adirik/grounding-dino:efd10a8ddc57ea28773327e881ce95e20cc1d734c589f7dd01d2036921ed78aa',
          input: {
            image: preparedImageUrl,
            query: input.query,
            box_threshold: input.box_threshold || 0.25,
            text_threshold: input.text_threshold || 0.25,
            show_visualisation: input.show_visualisation || false
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Replicate API error: ${response.status} ${response.statusText}`);
      }

      const prediction = await response.json();
      const result = await this.waitForCompletion(prediction.id);
      
      console.log(`[Replicate] Grounding DINO completed with ${result.detections?.length || 0} detections`);
      
      return result;
      
    } catch (error) {
      console.error('[Replicate] Grounding DINO failed:', error);
      throw new GhostPipelineError(
        `Grounding DINO detection failed: ${error.message}`,
        'GROUNDING_DINO_FAILED',
        'person_detection',
        error
      );
    }
  }

  async waitForCompletion(predictionId, timeoutMs = 300000) {
    const startTime = Date.now();
    const pollInterval = 2000; // 2 seconds
    
    while (Date.now() - startTime < timeoutMs) {
      try {
        const response = await fetch(`${this.config.baseUrl}/predictions/${predictionId}`, {
          headers: {
            'Authorization': `Token ${this.config.apiToken}`,
          }
        });

        if (!response.ok) {
          throw new Error(`Poll error: ${response.status} ${response.statusText}`);
        }

        const prediction = await response.json();
        
        console.log(`[Replicate] Prediction status: ${prediction.status}`);
        
        if (prediction.status === 'succeeded') {
          return prediction.output;
        }
        
        if (prediction.status === 'failed') {
          throw new Error(`Prediction failed: ${prediction.error}`);
        }
        
        if (prediction.status === 'canceled') {
          throw new Error('Prediction was canceled');
        }
        
        await new Promise(resolve => setTimeout(resolve, pollInterval));
        
      } catch (error) {
        if (error.message.includes('Prediction failed')) {
          throw error;
        }
        console.warn('[Replicate] Poll attempt failed, retrying...', error.message);
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      }
    }
    
    throw new Error(`Prediction timed out after ${timeoutMs}ms`);
  }
}

async function testCompleteIntegration() {
  try {
    console.log('\n=== Testing Complete Grounding DINO Integration ===\n');
    
    // Load test image as base64
    const imagePath = '/Users/Peter/ghost claude code/Input/resized/hemd-small.jpg';
    console.log(`[Test] Loading image from: ${imagePath}`);
    
    if (!fs.existsSync(imagePath)) {
      throw new Error(`Test image not found: ${imagePath}`);
    }
    
    const imageBuffer = fs.readFileSync(imagePath);
    const base64 = imageBuffer.toString('base64');
    const dataUrl = `data:image/jpeg;base64,${base64}`;
    
    console.log(`[Test] Image size: ${imageBuffer.length} bytes`);
    console.log(`[Test] Testing with base64 data URL (${dataUrl.substring(0, 50)}...)`);
    
    // Test Grounding DINO with base64 → HTTP conversion
    const replicateToken = process.env.GROUNDED_SAM_API_KEY || 'r8_7SMbcKeQeFKhh4jEHPhtu0ctSo8aXuF4IK8Ye';
    const replicateService = new ReplicateService({ apiToken: replicateToken });
    
    console.log('\n[Test] Testing person detection with base64 → HTTP conversion...');
    
    const result = await replicateService.runGroundingDino({
      image: dataUrl, // Base64 data URL - should trigger conversion
      query: 'person, human, body, skin, face, hands, arms, legs',
      box_threshold: 0.3,
      text_threshold: 0.3,
      show_visualisation: false
    });
    
    console.log('\n[Test] ✅ SUCCESS! Grounding DINO with base64 → HTTP conversion completed');
    console.log(`[Test] Detections found: ${result.detections?.length || 0}`);
    
    if (result.detections && result.detections.length > 0) {
      console.log('\n[Test] Detection details:');
      result.detections.forEach((detection, index) => {
        console.log(`  ${index + 1}. Label: "${detection.label}" | Confidence: ${detection.confidence.toFixed(3)} | Box: [${detection.box.map(n => n.toFixed(2)).join(', ')}]`);
      });
    }
    
    return result;
    
  } catch (error) {
    console.error('\n[Test] ❌ FAILED:', error.message);
    
    // Check if it's the expected fallback error
    if (error.code === 'BASE64_NOT_SUPPORTED') {
      console.log('\n[Test] ℹ️  This is expected fallback behavior - base64 conversion failed, triggering analytical polygon generation');
      return { fallback: true, reason: error.message };
    }
    
    throw error;
  }
}

// Run test
testCompleteIntegration()
  .then(result => {
    if (result.fallback) {
      console.log('\n🔄 Fallback triggered successfully');
    } else {
      console.log('\n✅ Complete integration working!');
    }
  })
  .catch(error => {
    console.error('\n💥 Integration test failed:', error);
    process.exit(1);
  });