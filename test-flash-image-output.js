#!/usr/bin/env node

/**
 * Test Flash Image 2.5 Generation and Save Output
 */

const fs = require('fs').promises;
const path = require('path');

async function testAndSaveFlashImage() {
  console.log('🧪 Testing Flash Image 2.5 Generation and Saving Output');
  console.log('=====================================================');
  
  try {
    // Use smaller test image for faster processing
    const testImagePath = '/Users/Peter/ghost claude code/Input/hemd.jpg';
    const exists = await fs.access(testImagePath).then(() => true).catch(() => false);
    
    if (!exists) {
      console.log('❌ Test image not found at:', testImagePath);
      return;
    }

    // Read and convert to base64
    const imageBuffer = await fs.readFile(testImagePath);
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    
    console.log(`✅ Found test image: ${testImagePath}`);
    console.log(`📊 Image size: ${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`);
    console.log(`🚀 Sending request to pipeline...`);
    
    const response = await fetch('http://localhost:3001/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        aOnModelUrl: base64Image,
        bFlatlayUrl: base64Image, // Use same image for both
        config: { 
          skipPersonScrub: true,
          enableFlashGeneration: true 
        }
      })
    });
    
    const result = await response.json();
    
    console.log('\\n📊 Pipeline Response:');
    console.log('===================');
    console.log(`Status: ${response.status}`);
    
    if (response.status === 200 && result.flashImageUrl) {
      console.log('✅ SUCCESS - Flash Image 2.5 generated!');
      console.log(`Processing time: ${result.processingTime}ms`);
      
      // Extract base64 data from data URL
      if (result.flashImageUrl.startsWith('data:image/')) {
        const base64Data = result.flashImageUrl.split(',')[1];
        const mimeType = result.flashImageUrl.split(',')[0].split(':')[1].split(';')[0];
        const extension = mimeType.includes('png') ? 'png' : 'jpg';
        
        // Save the generated image
        const outputPath = `/Users/Peter/ghost claude code/flash-generated-output.${extension}`;
        const imageBuffer = Buffer.from(base64Data, 'base64');
        
        await fs.writeFile(outputPath, imageBuffer);
        
        console.log(`\\n🎨 Generated Image Saved:`)
        console.log(`📁 Path: ${outputPath}`);
        console.log(`📏 Size: ${(imageBuffer.length / 1024).toFixed(1)}KB`);
        console.log(`🖼️  Format: ${mimeType}`);
        console.log(`\\n✅ Flash Image 2.5 is working perfectly!`);
        
        return outputPath;
      } else {
        console.log('⚠️ No Flash image URL in response');
      }
      
    } else {
      console.log('❌ FAILED - Pipeline error:');
      console.log(`Error: ${result.error}`);
      console.log(`Details: ${result.details}`);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testAndSaveFlashImage().catch(console.error);