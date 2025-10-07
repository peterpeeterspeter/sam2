#!/usr/bin/env node

/**
 * Simple script to get Flash Image 2.5 output
 */

const fs = require('fs').promises;

async function getFlashOutput() {
  console.log('🎨 Getting Flash Image 2.5 Generated Output...');
  
  try {
    console.log('📡 Making request to pipeline...');
    
    const response = await fetch('http://localhost:3001/api/ghost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        aOnModelUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwC/gA==',
        bFlatlayUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwC/gA==',
        config: { 
          skipPersonScrub: true,
          enableFlashGeneration: true,
          maxPolygons: 1,
          fastMode: true
        }
      })
    });
    
    const result = await response.json();
    
    if (response.status === 200) {
      console.log('✅ Pipeline completed successfully!');
      
      if (result.flashImageUrl && result.flashImageUrl.startsWith('data:image/')) {
        const base64Data = result.flashImageUrl.split(',')[1];
        const mimeType = result.flashImageUrl.split(',')[0].split(':')[1].split(';')[0];
        const extension = mimeType.includes('png') ? 'png' : 'jpg';
        
        const outputPath = `/Users/Peter/ghost claude code/flash-output.${extension}`;
        const imageBuffer = Buffer.from(base64Data, 'base64');
        
        await fs.writeFile(outputPath, imageBuffer);
        
        console.log(`\\n🎨 Flash Image 2.5 Generated Successfully!`);
        console.log(`📁 Saved to: ${outputPath}`);
        console.log(`📏 Size: ${(imageBuffer.length / 1024).toFixed(1)}KB`);
        console.log(`🖼️ Format: ${mimeType}`);
        
        return outputPath;
      } else {
        console.log('❌ No flash image in response');
        console.log('Available keys:', Object.keys(result));
      }
    } else {
      console.log('❌ Pipeline failed:', result.error);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

getFlashOutput().catch(console.error);