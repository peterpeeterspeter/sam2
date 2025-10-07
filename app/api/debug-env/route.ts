/**
 * Debug Environment Variables
 */

import { NextResponse } from "next/server";

export async function GET() {
  const envCheck = {
    timestamp: new Date().toISOString(),
    nodeEnv: process.env.NODE_ENV,
    
    // Check all API keys (masked for security)
    groundedSamKey: {
      exists: !!process.env.GROUNDED_SAM_API_KEY,
      length: process.env.GROUNDED_SAM_API_KEY?.length || 0,
      prefix: process.env.GROUNDED_SAM_API_KEY?.substring(0, 5) || 'none',
      isReplicateToken: process.env.GROUNDED_SAM_API_KEY?.startsWith('r8_') || false
    },
    
    falAiKey: {
      exists: !!process.env.FAL_AI_API_KEY,
      length: process.env.FAL_AI_API_KEY?.length || 0,
      prefix: process.env.FAL_AI_API_KEY?.substring(0, 5) || 'none'
    },
    
    geminiKey: {
      exists: !!process.env.GEMINI_API_KEY,
      length: process.env.GEMINI_API_KEY?.length || 0,
      prefix: process.env.GEMINI_API_KEY?.substring(0, 5) || 'none'
    }
  };

  console.log('[Debug] Environment check:', envCheck);

  return NextResponse.json(envCheck);
}
