#!/usr/bin/env node

/**
 * Test Canvas Fix
 * Verifies that Canvas context issues are resolved
 */

const { createCanvas } = require('canvas');

async function testCanvasCreation() {
  console.log('🧪 Testing Canvas creation and context access...');
  
  try {
    // Test 1: Basic canvas creation
    console.log('1. Creating canvas...');
    const canvas = createCanvas(512, 512);
    console.log('✅ Canvas created successfully');
    
    // Test 2: Getting 2D context
    console.log('2. Getting 2D context...');
    const ctx = canvas.getContext('2d');
    console.log('✅ 2D context obtained successfully');
    console.log(`   Context type: ${typeof ctx}`);
    console.log(`   Context constructor: ${ctx.constructor.name}`);
    
    // Test 3: Basic drawing operations
    console.log('3. Testing basic drawing...');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 100, 100);
    console.log('✅ Basic drawing operations work');
    
    // Test 4: Getting ImageData
    console.log('4. Testing ImageData extraction...');
    const imageData = ctx.getImageData(0, 0, 100, 100);
    console.log('✅ ImageData extraction works');
    console.log(`   ImageData dimensions: ${imageData.width}x${imageData.height}`);
    console.log(`   ImageData data length: ${imageData.data.length}`);
    
    // Test 5: Canvas buffer extraction
    console.log('5. Testing canvas buffer extraction...');
    const buffer = canvas.toBuffer('image/png');
    console.log('✅ Canvas buffer extraction works');
    console.log(`   Buffer size: ${buffer.length} bytes`);
    
    console.log('\n🎉 All Canvas tests passed! Canvas functionality is working correctly.');
    
  } catch (error) {
    console.error('❌ Canvas test failed:', error.message);
    console.error('   Stack:', error.stack);
  }
}

testCanvasCreation();