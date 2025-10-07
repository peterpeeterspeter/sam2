/**
 * Dynamic route for serving temporary images by ID
 */

import { NextRequest, NextResponse } from 'next/server';

// Import the store from the parent route (in production this would be Redis or DB)
// For now, we'll recreate the store reference
declare global {
  var tempImageStore: Map<string, { data: string; mimeType: string; timestamp: number }> | undefined;
}

if (!global.tempImageStore) {
  global.tempImageStore = new Map();
}

const tempImageStore = global.tempImageStore;

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const imageId = params.id;
  
  if (!imageId) {
    return NextResponse.json({ error: 'Image ID required' }, { status: 400 });
  }
  
  const image = tempImageStore.get(imageId);
  
  if (!image) {
    return NextResponse.json({ error: 'Image not found or expired' }, { status: 404 });
  }
  
  try {
    // Convert base64 to buffer
    const buffer = Buffer.from(image.data, 'base64');
    
    console.log(`[TempImage] Serving image ${imageId}, size: ${buffer.length} bytes`);
    
    // Return image with appropriate headers
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': image.mimeType,
        'Content-Length': buffer.length.toString(),
        'Cache-Control': 'public, max-age=3600', // 1 hour cache
        'Access-Control-Allow-Origin': '*', // Allow cross-origin access
      },
    });
    
  } catch (error) {
    console.error('[TempImage] Error serving image:', error);
    return NextResponse.json({ error: 'Failed to serve image' }, { status: 500 });
  }
}