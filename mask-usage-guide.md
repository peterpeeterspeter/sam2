# 🎨 **Mask Usage Guide - Ghost Mannequin Pipeline**

## **How Masks Flow Through the Pipeline**

### **1. SAM v2 Mask Generation**
```typescript
// Step 1: Grounding DINO detection
const detections = await groundingDINO(image, prompts);

// Step 2: SAM v2 segmentation  
const masks = await sam2Segmentation(image, detections);
// Returns: Array of mask URLs from Replicate API
```

### **2. Mask Processing & Union**
```typescript
// Fetch and process masks
const fetchedMasks = await Promise.all(
  maskUrls.map(url => fetchAndProcessMask(url))
);

// Create union mask (bitwise OR operation)
const unionMask = new Uint8Array(width * height);
for (const mask of fetchedMasks) {
  for (let i = 0; i < unionMask.length; i++) {
    unionMask[i] |= mask.data[i]; // Combine all masks
  }
}
```

### **3. Contour Extraction**
```typescript
// Convert union mask to polygon coordinates
const contours = findContoursWithOrientation(unionMask, width, height);

// Simplify for performance
const simplified = simplifyPolygonClosed(contours.outer, 1.5);

// Generate final polygon
const polygon = {
  name: 'garment',
  pts: coordinatePairs,
  holes: holeContours,
  area: calculatedArea
};
```

## **📋 Practical Use Cases**

### **A. Direct Mask Application**
```typescript
// Use masks for:
1. Background removal
2. Color replacement  
3. Texture overlay
4. Shadow generation
5. Lighting effects
```

### **B. Polygon Operations**
```typescript
// Convert masks to polygons for:
1. Vector graphics export
2. CAD integration
3. Pattern making
4. Size calculations
5. Quality control
```

### **C. Quality Analysis**
```typescript
// Analyze masks for:
1. Symmetry detection (88% achieved)
2. Edge smoothness (2.2px roughness)
3. Completeness scoring
4. Hole validation
5. Shape classification
```

## **🔧 Advanced Mask Techniques**

### **1. Multi-Layer Masking**
```javascript
// Example: Separate body and sleeves
const bodyMask = masks.filter(m => m.area > 50000);
const sleeveMasks = masks.filter(m => m.area < 50000);

// Process separately
const bodyPolygon = createPolygonFromMask(bodyMask);
const sleevePolygons = sleeveMasks.map(createPolygonFromMask);
```

### **2. Mask Refinement Pipeline**
```javascript
// Current pipeline stages:
1. Raw SAM masks → Union creation
2. Union mask → Contour detection  
3. Contours → Polygon simplification
4. Polygons → Quality validation
5. Final polygons → Ghost mannequin generation
```

### **3. Custom Mask Processing**
```javascript
// Add custom processing steps:
const customMask = await applyCustomProcessing(unionMask, {
  erosion: 3,      // Shrink mask by 3px
  dilation: 2,     // Expand mask by 2px  
  smoothing: 1.5,  // Gaussian smoothing
  threshold: 127   // Binary threshold
});
```

## **💡 Integration Examples**

### **Example 1: Extract Garment Region**
```javascript
// Get the actual garment pixels
function extractGarmentRegion(originalImage, mask) {
  const canvas = createCanvas(mask.width, mask.height);
  const ctx = canvas.getContext('2d');
  
  // Draw original image
  ctx.drawImage(originalImage, 0, 0);
  
  // Apply mask (keep only garment pixels)
  const imageData = ctx.getImageData(0, 0, mask.width, mask.height);
  for (let i = 0; i < mask.data.length; i++) {
    if (mask.data[i] === 0) {
      // Transparent where mask is 0
      imageData.data[i * 4 + 3] = 0; // Alpha = 0
    }
  }
  
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL();
}
```

### **Example 2: Generate Pattern Template**
```javascript
// Convert mask to sewing pattern
function createPattern(polygon) {
  return {
    outerBoundary: polygon.pts,
    holes: polygon.holes || [],
    seams: calculateSeamLines(polygon),
    grainLine: calculateGrainDirection(polygon),
    notches: generateNotches(polygon),
    measurements: {
      width: polygon.bbox[2],
      height: polygon.bbox[3], 
      area: polygon.area
    }
  };
}
```

### **Example 3: Quality Control Automation**
```javascript
// Automated quality checks using masks
function validateGarment(mask, polygon) {
  const quality = {
    symmetry: calculateSymmetry(polygon.pts),      // 88%
    completeness: calculateCompleteness(mask),     // 25%
    edgeQuality: calculateEdgeRoughness(polygon),  // 2.2px
    holeCount: polygon.holes?.length || 0,        // 5 holes
    
    // Pass/fail criteria
    passed: true,
    issues: []
  };
  
  if (quality.symmetry < 0.5) {
    quality.passed = false;
    quality.issues.push('Poor symmetry');
  }
  
  return quality;
}
```

## **🚀 Next Steps**

### **1. Custom Mask Filters**
- Add morphological operations (erosion, dilation)
- Implement edge smoothing algorithms
- Create hole-filling routines

### **2. Multi-Format Export**  
- SVG vector paths from polygons
- DXF files for CAD software
- JSON for web applications
- Binary masks for image processing

### **3. Real-Time Processing**
- WebSocket streaming for live masks
- Canvas-based mask editing
- Interactive polygon adjustment
- Live quality feedback

### **4. Integration APIs**
```javascript
// Proposed mask API endpoints
GET  /api/masks/:sessionId        // Get all masks
POST /api/masks/:sessionId/refine // Refine mask quality  
POST /api/masks/:sessionId/export // Export in format
PUT  /api/masks/:sessionId/edit   // Manual mask editing
```

---

**The masks are the foundation of the entire Ghost Mannequin pipeline** - they enable precise garment detection, accurate background removal, and professional product photography automation! 🎯