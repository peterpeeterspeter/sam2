#!/usr/bin/env node

/**
 * Debug Pipeline Object Issue
 * Test exactly what the pipeline is returning to identify the object vs URL issue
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

async function debugPipelineObject() {
    console.log('🔍 Debugging Pipeline Object vs URL Issue');
    console.log('==========================================');
    
    // Wait for circuit breaker timeout (usually 60 seconds)
    console.log('⏳ Waiting 65 seconds for circuit breaker timeout...');
    await new Promise(resolve => setTimeout(resolve, 65000));
    
    const hemdFlatlayPath = path.join(__dirname, 'Input/resized/hemd-small.jpg');
    
    if (!fs.existsSync(hemdFlatlayPath)) {
        console.error('❌ HEMD flatlay image not found:', hemdFlatlayPath);
        return;
    }
    
    const bFlatlayUrl = imageToDataURL(hemdFlatlayPath);
    
    try {
        console.log('\n🚀 Testing pipeline after circuit breaker timeout...');
        
        const requestBody = {
            aOnModelUrl: bFlatlayUrl, 
            bFlatlayUrl,
            config: {
                skipPersonScrub: true,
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
        
        console.log(`\n🎉 Pipeline completed! Let's analyze the result structure...`);
        
        // Deep inspection of result structure
        console.log('\n🔍 DETAILED RESULT ANALYSIS:');
        console.log('============================');
        console.log(`typeof result: ${typeof result}`);
        console.log(`result keys: ${Object.keys(result)}`);
        
        if (result.imageUrl !== undefined) {
            console.log(`\n📸 imageUrl Analysis:`);
            console.log(`  typeof result.imageUrl: ${typeof result.imageUrl}`);
            console.log(`  result.imageUrl value: ${JSON.stringify(result.imageUrl, null, 2)}`);
            
            if (typeof result.imageUrl === 'object' && result.imageUrl !== null) {
                console.log(`  🚨 FOUND THE ISSUE! imageUrl is an object:`);
                console.log(`  Object keys: ${Object.keys(result.imageUrl)}`);
                console.log(`  Object stringified: ${JSON.stringify(result.imageUrl, null, 2)}`);
            } else if (typeof result.imageUrl === 'string') {
                console.log(`  ✅ imageUrl is a string: ${result.imageUrl.substring(0, 100)}...`);
            } else {
                console.log(`  ❓ imageUrl is neither string nor object: ${result.imageUrl}`);
            }
        } else {
            console.log(`❌ No imageUrl property found in result`);
        }
        
        // Check all properties for objects that should be URLs
        for (const [key, value] of Object.entries(result)) {
            if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                console.log(`\n🚨 Object property found: ${key}`);
                console.log(`  Type: ${typeof value}`);
                console.log(`  Value: ${JSON.stringify(value, null, 2)}`);
                
                // Check if it has URL-like properties
                if (value.url || value.imageUrl || value.dataUrl) {
                    console.log(`  💡 This object contains URL properties!`);
                    if (value.url) console.log(`    url: ${value.url}`);
                    if (value.imageUrl) console.log(`    imageUrl: ${value.imageUrl}`);
                    if (value.dataUrl) console.log(`    dataUrl: ${value.dataUrl?.substring(0, 50)}...`);
                }
            }
        }
        
        // Save result for detailed analysis
        const resultPath = path.join(__dirname, 'debug-pipeline-object-result.json');
        fs.writeFileSync(resultPath, JSON.stringify(result, null, 2));
        console.log(`\n💾 Full result saved to: ${resultPath}`);
        
        console.log('\n✅ Debug analysis complete!');
        
    } catch (error) {
        console.error('❌ Debug test failed:', error.message);
        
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

debugPipelineObject();