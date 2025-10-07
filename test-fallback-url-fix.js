#!/usr/bin/env node

/**
 * Test Fallback URL Persistence Fix
 * Verifies that pipeline fallbacks now return URL strings instead of objects
 */

const fs = require('fs');
const path = require('path');

function imageToDataURL(imagePath) {
    const imageBuffer = fs.readFileSync(imagePath);
    const base64 = imageBuffer.toString('base64');
    const ext = path.extname(imagePath).toLowerCase();
    const mimeType = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
    return `data:${mimeType};base64,${base64}`;
}

async function testFallbackUrlFix() {
    console.log('🔧 Testing Fallback URL Persistence Fix');
    console.log('=====================================');
    
    // Check if HEMD images exist
    const hemdFlatlayPath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    
    if (!fs.existsSync(hemdFlatlayPath)) {
        console.error('❌ HEMD flatlay image not found:', hemdFlatlayPath);
        return;
    }
    
    console.log('✅ Converting image to data URL...');
    const bFlatlayUrl = imageToDataURL(hemdFlatlayPath);
    
    try {
        console.log('\n📡 Testing pipeline with fallback URL fix...');
        
        const requestBody = {
            // Send both A and B for now (will fix input bias later)
            aOnModelUrl: bFlatlayUrl, // Use same image for both to minimize variables
            bFlatlayUrl,
            config: {
                skipPersonScrub: true,
                enableArtifactPersistence: false,
                qualityGateOverride: true,
                bypassHealthCheck: false // Let's see if fallback URL fix helps with health
            }
        };
        
        const startTime = Date.now();
        
        // Make request to local API endpoint
        const response = await fetch('http://localhost:3000/api/ghost', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
        });
        
        const processingTime = Date.now() - startTime;
        
        console.log(`\n📊 Response Status: ${response.status}`);
        console.log(`⏱️  Processing Time: ${processingTime}ms`);
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error(`❌ API request failed: ${response.status}`);
            console.error('Error details:', errorText);
            
            // Check if it's still a health check issue or if we're making progress
            if (response.status === 503) {
                console.log('\n💡 Still health check failure. This indicates the circuit breaker');
                console.log('   needs more time to recover, but our URL fix should help once it opens.');
            }
            return;
        }
        
        const result = await response.json();
        
        console.log(`\n🎉 Pipeline completed successfully!`);
        
        // Validate that we now get proper URL strings
        console.log('\n🔍 URL Validation Results:');
        console.log('==========================');
        console.log(`imageUrl type: ${typeof result.imageUrl}`);
        console.log(`imageUrl value: ${result.imageUrl?.substring(0, 100)}...`);
        
        if (typeof result.imageUrl === 'string') {
            if (result.imageUrl.startsWith('http') || result.imageUrl.startsWith('/') || result.imageUrl.startsWith('data:image/')) {
                console.log('✅ Valid URL format detected!');
                console.log(`   - Starts with: ${result.imageUrl.substring(0, 20)}...`);
                
                // Check if it's a fallback URL
                if (result.imageUrl.includes('fallback')) {
                    console.log('✅ Fallback URL persistence working correctly!');
                }
            } else {
                console.log('❌ Invalid URL format');
            }
        } else {
            console.log('❌ imageUrl is not a string - fallback fix not working');
        }
        
        // Quality assessment validation
        if (result.metrics?.qualityScore) {
            console.log('\n📊 Quality Assessment:');
            console.log(`   Quality Score: ${(result.metrics.qualityScore * 100).toFixed(1)}%`);
            
            if (result.metrics.qualityDetails) {
                console.log('✅ Comprehensive quality assessment executed!');
                console.log(`   - Visual: ${(result.metrics.qualityDetails.visualScore * 100).toFixed(1)}%`);
                console.log(`   - Geometric: ${(result.metrics.qualityDetails.geometricScore * 100).toFixed(1)}%`);
                console.log(`   - Technical: ${(result.metrics.qualityDetails.technicalScore * 100).toFixed(1)}%`);
                console.log(`   - Commercial: ${(result.metrics.qualityDetails.commercialScore * 100).toFixed(1)}%`);
            } else {
                console.log('⚠️  Basic quality score only - may indicate fallback mode');
            }
        }
        
        // Save result for analysis
        const resultPath = path.join(__dirname, 'fallback-url-test-result.json');
        fs.writeFileSync(resultPath, JSON.stringify(result, null, 2));
        console.log(`\n💾 Result saved to: ${resultPath}`);
        
        console.log('\n✅ Fallback URL Persistence Test Complete!');
        
        if (typeof result.imageUrl === 'string' && 
            (result.imageUrl.startsWith('http') || result.imageUrl.startsWith('/') || result.imageUrl.startsWith('data:'))) {
            console.log('🎉 SUCCESS: Pipeline now returns valid URL strings!');
            console.log('    Quality assessment should now work correctly with fallback images.');
        } else {
            console.log('❌ FAILURE: Pipeline still returning non-URL objects');
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        
        if (error.message.includes('ECONNREFUSED') || error.message.includes('fetch failed')) {
            console.log('\n💡 Suggestion: Make sure the Next.js development server is running:');
            console.log('   npm run dev');
        }
    }
}

// Check if fetch is available (Node 18+)
if (typeof fetch === 'undefined') {
    global.fetch = require('node-fetch');
}

testFallbackUrlFix();