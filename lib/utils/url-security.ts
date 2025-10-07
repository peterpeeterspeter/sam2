/**
 * URL Security and Base URL Resolution
 * Prevents SSRF attacks and canonicalizes URLs across environments
 */

/**
 * Resolve base URL from environment or request headers
 * Supports proxy headers for proper URL generation in production
 */
export function resolveBaseUrl(req?: Request): string {
  // Explicit environment override takes precedence
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL;
  }
  
  // Extract from request headers (proxy-aware)
  if (req) {
    const proto = req.headers.get('x-forwarded-proto') ?? 
                  req.headers.get('x-forwarded-protocol') ?? 
                  'http';
    const host = req.headers.get('x-forwarded-host') ?? 
                 req.headers.get('host') ?? 
                 'localhost:3000';
    return `${proto}://${host}`;
  }
  
  // Development fallback
  return 'http://localhost:3000';
}

/**
 * Get allowed hosts for URL validation
 * Includes own domain and configured CDN/storage hosts
 */
function getAllowedHosts(): Set<string> {
  const hosts = new Set<string>();
  
  // Add own domain
  try {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    hosts.add(new URL(appUrl).host);
  } catch {
    hosts.add('localhost:3000'); // Fallback
  }
  
  // Add CDN/storage domains
  if (process.env.CDN_URL) {
    try {
      hosts.add(new URL(process.env.CDN_URL).host);
    } catch {
      // Skip invalid CDN URL
    }
  }
  
  // Add S3/cloud storage domains if configured
  if (process.env.AWS_S3_BUCKET) {
    hosts.add(`${process.env.AWS_S3_BUCKET}.s3.amazonaws.com`);
    hosts.add(`${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com`);
  }
  
  // Development: allow localhost variants
  if (process.env.NODE_ENV === 'development') {
    hosts.add('localhost:3000');
    hosts.add('127.0.0.1:3000');
    hosts.add('0.0.0.0:3000');
  }
  
  return hosts;
}

/**
 * Validate if a URL is allowed for server-side fetching
 * Prevents SSRF attacks by whitelisting known safe hosts
 */
export function isAllowedUrl(urlString: string): boolean {
  try {
    const url = new URL(urlString);
    
    // Only allow HTTP/HTTPS protocols
    if (!['http:', 'https:'].includes(url.protocol)) {
      return false;
    }
    
    // Check against whitelist
    const allowedHosts = getAllowedHosts();
    return allowedHosts.has(url.host);
    
  } catch {
    // Invalid URL
    return false;
  }
}

/**
 * Assert that a URL is allowed, throwing if not
 * Use this before server-side fetch operations
 */
export function assertAllowedUrl(urlString: string): string {
  if (!isAllowedUrl(urlString)) {
    throw new Error(`Disallowed image host: ${urlString}`);
  }
  return urlString;
}

/**
 * Validate URL format and security constraints
 * Returns true if URL is valid and safe to use
 */
export function isValidImageUrl(urlString: string): boolean {
  if (!urlString || typeof urlString !== 'string') {
    return false;
  }
  
  // Data URLs are always allowed (already base64)
  if (urlString.startsWith('data:image/')) {
    return true;
  }
  
  // HTTP/HTTPS URLs must be on whitelist
  if (urlString.startsWith('http')) {
    return isAllowedUrl(urlString);
  }
  
  // Reject relative URLs, file://, etc.
  return false;
}

/**
 * Parse data URL to extract MIME type and data
 */
export function parseDataUrl(dataUrl: string): { mime: string; data: Buffer } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid data URL format');
  }
  
  const [, mime, base64Data] = match;
  return {
    mime,
    data: Buffer.from(base64Data, 'base64')
  };
}

/**
 * Get file extension from MIME type
 */
export function extFromMime(mimeType: string): string {
  switch (mimeType) {
    case 'image/png': return 'png';
    case 'image/jpeg': return 'jpg';
    case 'image/webp': return 'webp';
    case 'image/gif': return 'gif';
    default: return 'bin';
  }
}