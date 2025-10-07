/**
 * Temporary Image Serving API
 * Converts base64 images to publicly accessible HTTP URLs
 */

import { NextRequest, NextResponse } from 'next/server';

// Global storage for temporary images (production would use Redis or similar)
declare global {
  var tempImageStore: Map<string, { data: string; mimeType: string; timestamp: number }> | undefined;
}

if (!global.tempImageStore) {
  global.tempImageStore = new Map();
  
  // Cleanup old images every hour
  setInterval(() => {
    const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
    for (const [id, image] of global.tempImageStore!.entries()) {
      if (image.timestamp < oneDayAgo) {
        global.tempImageStore!.delete(id);
      }
    }
  }, 60 * 60 * 1000);
}

const tempImageStore = global.tempImageStore;

export async function POST(request: NextRequest) {
  try {
    const { base64DataUrl } = await request.json();
    
    if (!base64DataUrl || !base64DataUrl.startsWith('data:')) {
      return NextResponse.json(
        { error: 'Invalid base64 data URL' },
        { status: 400 }
      );
    }
    
    // Parse the data URL
    const [header, base64Data] = base64DataUrl.split(',');
    const mimeMatch = header.match(/data:([^;]+)/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    
    // Generate unique ID
    const imageId = `img_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    
    // Store temporarily
    tempImageStore.set(imageId, {
      data: base64Data,
      mimeType,
      timestamp: Date.now()
    });
    
    // Return public URL
    const baseUrl = process.env.NODE_ENV === 'development' 
      ? 'http://localhost:3000'
      : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    
    const publicUrl = `${baseUrl}/api/temp-image/${imageId}`;
    
    console.log(`[TempImage] Created public URL: ${publicUrl}`);
    
    return NextResponse.json({
      success: true,
      url: publicUrl,
      id: imageId,
      expiresIn: '24 hours'
    });
    
  } catch (error) {
    console.error('[TempImage] Error creating temp image:', error);
    return NextResponse.json(
      { error: 'Failed to create temporary image URL' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const imageId = url.pathname.split('/').pop();
  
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