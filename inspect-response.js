#!/usr/bin/env node

/**
 * Inspect the full pipeline response to find the Flash image
 */

const fs = require('fs').promises;

async function inspectResponse() {
  console.log('🔍 Inspecting Pipeline Response for Flash Image...');
  
  try {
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
          enableFlashGeneration: true 
        }
      })
    });
    
    const result = await response.json();
    
    console.log('📊 Full Response Structure:');
    console.log('============================');
    
    // Check all top-level fields
    for (const [key, value] of Object.entries(result)) {
      if (typeof value === 'string' && value.startsWith('data:image/')) {
        console.log(`🎨 FOUND IMAGE: ${key} -> ${value.substring(0, 50)}... (${value.length} chars)`);
        
        // Save this image
        const base64Data = value.split(',')[1];
        const mimeType = value.split(',')[0].split(':')[1].split(';')[0];
        const extension = mimeType.includes('png') ? 'png' : 'jpg';
        
        const outputPath = `/Users/Peter/ghost claude code/flash-image-${key}.${extension}`;
        const imageBuffer = Buffer.from(base64Data, 'base64');
        
        await fs.writeFile(outputPath, imageBuffer);
        console.log(`✅ Saved ${key} image to: ${outputPath} (${(imageBuffer.length / 1024).toFixed(1)}KB)`);
        
      } else if (typeof value === 'object' && value !== null) {
        console.log(`📁 ${key}: [object with ${Object.keys(value).length} keys]`);
        
        // Check nested objects for images
        for (const [nestedKey, nestedValue] of Object.entries(value)) {
          if (typeof nestedValue === 'string' && nestedValue.startsWith('data:image/')) {
            console.log(`  🎨 FOUND NESTED IMAGE: ${key}.${nestedKey} -> ${nestedValue.substring(0, 50)}...`);
            
            // Save nested image
            const base64Data = nestedValue.split(',')[1];
            const mimeType = nestedValue.split(',')[0].split(':')[1].split(';')[0];
            const extension = mimeType.includes('png') ? 'png' : 'jpg';
            
            const outputPath = `/Users/Peter/ghost claude code/flash-image-${key}-${nestedKey}.${extension}`;
            const imageBuffer = Buffer.from(base64Data, 'base64');
            
            await fs.writeFile(outputPath, imageBuffer);
            console.log(`  ✅ Saved ${key}.${nestedKey} image to: ${outputPath} (${(imageBuffer.length / 1024).toFixed(1)}KB)`);
          } else {
            console.log(`  📝 ${nestedKey}: ${typeof nestedValue} ${Array.isArray(nestedValue) ? `[${nestedValue.length}]` : ''}`);
          }
        }
      } else {
        console.log(`📝 ${key}: ${typeof value} ${Array.isArray(value) ? `[${value.length}]` : ''}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

inspectResponse().catch(console.error);