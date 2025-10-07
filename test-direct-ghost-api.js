#!/usr/bin/env node

/**
 * Direct Ghost Mannequin API Test
 * Uses data URLs to bypass file upload requirements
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

async function testDirectGhostAPI() {
    console.log('🚀 Direct Ghost Mannequin API Test');
    console.log('📸 Converting HEMD images to data URLs...');
    
    // Check if HEMD images exist
    const hemdFlatlayPath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    const hemdOnModelPath = path.join(__dirname, 'Input/resized/hemdNathalie-small.jpg');
    
    if (!fs.existsSync(hemdFlatlayPath)) {
        console.error('❌ HEMD flatlay image not found:', hemdFlatlayPath);
        return;
    }
    
    if (!fs.existsSync(hemdOnModelPath)) {
        console.error('❌ HEMD on-model image not found:', hemdOnModelPath);
        return;
    }
    
    console.log('✅ Converting images to data URLs...');
    const aOnModelUrl = imageToDataURL(hemdOnModelPath);
    const bFlatlayUrl = imageToDataURL(hemdFlatlayPath);
    
    console.log(`   👤 On-model: ${aOnModelUrl.substring(0, 50)}... (${aOnModelUrl.length} chars)`);
    console.log(`   📄 Flatlay: ${bFlatlayUrl.substring(0, 50)}... (${bFlatlayUrl.length} chars)`);
    
    try {
        console.log('\n📡 Calling Ghost Mannequin API with data URLs...');
        
        const requestBody = {
            aOnModelUrl,
            bFlatlayUrl,
            config: {
                skipPersonScrub: false,
                enableArtifactPersistence: false,
                qualityGateOverride: false
            }
        };
        
        const startTime = Date.now();
        
        // Make request to local API endpoint
        const response = await fetch('http://localhost:3001/api/ghost', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
        });
        
        const processingTime = Date.now() - startTime;
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error(`❌ API request failed: ${response.status}`);
            console.error('Error details:', errorText);
            return;
        }
        
        const result = await response.json();
        
        console.log(`\n🎉 Pipeline completed successfully in ${processingTime}ms!`);
        console.log('\n📊 Complete Results:');
        console.log('=====================================');
        console.log(`Session ID: ${result.sessionId}`);
        console.log(`Processing Time: ${result.processingTime}ms`);
        console.log(`Quality Score: ${(result.metrics.qualityScore * 100).toFixed(1)}%`);
        console.log(`Skin Percentage: ${(result.metrics.skinPct * 100).toFixed(1)}%`);
        
        console.log('\n⏱️  Stage Timings:');
        Object.entries(result.metrics.stageTimings).forEach(([stage, timing]) => {
            console.log(`   ${stage}: ${timing}ms`);
        });
        
        console.log('\n🖼️  Generated Image URL:');
        console.log(result.imageUrl);
        
        // Save the complete result
        const resultPath = path.join(__dirname, 'hemd-pipeline-result-new.json');
        fs.writeFileSync(resultPath, JSON.stringify(result, null, 2));
        console.log(`\n💾 Complete result saved to: ${resultPath}`);
        
        // If it's a data URL, save the image
        if (result.imageUrl.startsWith('data:image/')) {
            const base64Data = result.imageUrl.split(',')[1];
            const imageBuffer = Buffer.from(base64Data, 'base64');
            const imagePath = path.join(__dirname, 'hemd-ghost-mannequin-result.png');
            fs.writeFileSync(imagePath, imageBuffer);
            console.log(`🖼️  Ghost mannequin image saved to: ${imagePath}`);
        }
        
        console.log('\n✅ Real HEMD Ghost Mannequin Pipeline Test Complete!');
        
    } catch (error) {
        console.error('❌ Pipeline failed:', error.message);
        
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

testDirectGhostAPI();