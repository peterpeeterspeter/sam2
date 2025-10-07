const fs = require('fs');

// Create minimal test data
const testImage = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/wAARCABkAGQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUWEHInGBEzKRobHBCNHwFBUjYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+fr/2gAMAwEAAhEDEQA/APf6KKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD//2Q==';

console.log('🧪 Testing Masking Pipeline - Live Test');
console.log('=' .repeat(60));

async function testMasking() {
  try {
    const startTime = Date.now();
    
    const response = await fetch('http://localhost:3000/api/ghost', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aOnModelUrl: testImage,
        bFlatlayUrl: testImage,
        flatlay: true
      })
    });
    
    const duration = Date.now() - startTime;
    
    if (!response.ok) {
      const errorText = await response.text();
      console.log('❌ API Response Status:', response.status);
      console.log('❌ Error:', errorText.substring(0, 500));
      return;
    }
    
    const result = await response.json();
    
    console.log('⏱️  Response Time:', duration + 'ms');
    console.log('📋 Status:', result.status);
    
    if (result.status === 'completed') {
      console.log('✅ MASKING PIPELINE SUCCESS!');
      console.log('🎭 Artifacts Generated:');
      console.log('  - Person mask:', !!result.artifacts?.a_personless_url);
      console.log('  - Skin mask:', !!result.artifacts?.a_skin_mask_url);
      console.log('  - Silhouette:', !!result.artifacts?.refined_silhouette_url);
      console.log('  - Polygons:', result.artifacts?.polygons?.length || 0);
      
      if (result.artifacts?.metrics) {
        console.log('📊 Quality Metrics:');
        console.log('  - Symmetry:', Math.round((result.artifacts.metrics.symmetry || 0) * 100) + '%');
        console.log('  - Edge quality:', result.artifacts.metrics.edge_roughness_px + 'px');
        console.log('  - Skin coverage:', Math.round((result.artifacts.metrics.skin_pct || 0) * 100) + '%');
      }
      
      console.log('🖼️  Final Image Generated:', !!result.imageUrl);
      console.log('📊 Quality Score:', result.qualityScore || 'N/A');
      
      // Save output
      if (result.imageUrl?.startsWith('data:image')) {
        const base64Data = result.imageUrl.split(',')[1];
        fs.writeFileSync('masking-test-output.jpg', Buffer.from(base64Data, 'base64'));
        console.log('💾 Output saved: masking-test-output.jpg');
      }
      
    } else {
      console.log('❌ Pipeline Failed');
      console.log('Error:', result.error || 'Unknown error');
      if (result.details) {
        console.log('Details:', JSON.stringify(result.details, null, 2));
      }
    }
    
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.log('❌ Connection refused - server not running on localhost:3000');
    } else {
      console.log('❌ Test Error:', error.message);
    }
  }
}

testMasking();