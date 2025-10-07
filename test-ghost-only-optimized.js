#!/usr/bin/env node

/**
 * Test Ghost-Only Optimized Pipeline
 * Tests the P0 fixes: person scrub skip, URL security, success metrics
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

async function testGhostOnlyOptimized() {
    console.log('🚀 Testing Ghost-Only Optimized Pipeline');
    console.log('=========================================');
    
    const hemdFlatlayPath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    
    if (!fs.existsSync(hemdFlatlayPath)) {
        console.error('❌ HEMD flatlay image not found:', hemdFlatlayPath);
        return;
    }
    
    console.log('✅ Converting image to data URL...');
    const bFlatlayUrl = imageToDataURL(hemdFlatlayPath);
    
    try {
        console.log('\n🎯 Testing ghost-only mode (should skip person scrub)...');
        
        const requestBody = {
            // Ghost-only: same image for both (triggers ghost-only detection)
            aOnModelUrl: bFlatlayUrl, // Same as flatlay = ghost-only mode
            bFlatlayUrl,
            config: {
                skipPersonScrub: false, // Test that auto-detection overrides this
                enableArtifactPersistence: false,
                qualityGateOverride: true,
                bypassHealthCheck: false
            }
        };
        
        const startTime = Date.now();
        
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
            return;
        }
        
        const result = await response.json();
        
        console.log(`\n🎉 Pipeline completed! Analyzing optimizations...`);
        
        // Check P0 optimizations
        console.log('\n🔍 P0 OPTIMIZATION ANALYSIS:');
        console.log('=============================');
        
        // 1. Ghost-only detection and person scrub skip
        const personScrubTime = result.metadata?.stageTimings?.personScrub || 0;
        if (personScrubTime < 1000) { // Less than 1 second indicates it was skipped
            console.log('✅ Person scrub was skipped (ghost-only optimization working)');
            console.log(`   Person scrub time: ${personScrubTime}ms`);
        } else {
            console.log('❌ Person scrub was NOT skipped');
            console.log(`   Person scrub time: ${personScrubTime}ms`);
        }
        
        // 2. URL security and validation
        const imageUrl = result.imageUrl;
        const isValidUrl = typeof imageUrl === 'string' && 
                          (imageUrl.startsWith('http') || imageUrl.startsWith('data:image/'));
        
        if (isValidUrl) {
            console.log('✅ Valid URL returned');
            console.log(`   URL type: ${imageUrl.startsWith('data:') ? 'data URL' : 'HTTP URL'}`);
            if (imageUrl.startsWith('http://localhost:3000/fallback/')) {
                console.log('✅ Fallback URL persistence working correctly');
            }
        } else {
            console.log('❌ Invalid URL returned');
            console.log(`   URL: ${imageUrl}`);
        }
        
        // 3. Success metrics
        const healthStatus = result.stabilityMetrics?.healthStatus;
        const successRate = result.stabilityMetrics?.successRate;
        
        console.log(`Health Status: ${healthStatus}`);
        console.log(`Success Rate: ${successRate}%`);
        
        if (healthStatus === 'HEALTHY' && isValidUrl) {
            console.log('✅ Success metrics should be positive');
        } else {
            console.log('⚠️  Success metrics may be affected by health/URL issues');
        }
        
        // 4. Performance improvements
        console.log(`\n⚡ PERFORMANCE SUMMARY:`);
        console.log(`   Total time: ${processingTime}ms`);
        console.log(`   Background removal: ${result.metadata?.stageTimings?.backgroundRemoval || 'N/A'}ms`);
        console.log(`   Person scrub: ${personScrubTime}ms`);
        console.log(`   Generation: ${result.metadata?.stageTimings?.generation || 'N/A'}ms`);
        
        if (processingTime < 10000) { // Less than 10 seconds
            console.log('✅ Fast processing achieved');
        } else {
            console.log('⚠️  Still slow - check for other bottlenecks');
        }
        
        // Save result for analysis
        const resultPath = path.join(__dirname, 'ghost-only-optimized-result.json');
        fs.writeFileSync(resultPath, JSON.stringify(result, null, 2));
        console.log(`\n💾 Result saved to: ${resultPath}`);
        
        console.log('\n✅ Ghost-Only Optimized Pipeline Test Complete!');
        
        // Final summary
        const optimizationsWorking = [
            personScrubTime < 1000 ? 'Person scrub skip' : null,
            isValidUrl ? 'URL security' : null,
            healthStatus === 'HEALTHY' ? 'Health metrics' : null,
            processingTime < 10000 ? 'Performance' : null
        ].filter(Boolean);
        
        console.log(`\n📋 Working optimizations: ${optimizationsWorking.join(', ')}`);
        console.log(`📋 Total optimizations tested: ${optimizationsWorking.length}/4`);
        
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

testGhostOnlyOptimized();