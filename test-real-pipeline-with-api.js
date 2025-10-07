#!/usr/bin/env node

/**
 * Real Ghost Mannequin Pipeline Test with Live APIs
 * Uses actual API keys to process real HEMD images
 */

const fs = require('fs');
const path = require('path');

async function testRealPipeline() {
    console.log('🚀 Starting Real Ghost Mannequin Pipeline Test');
    console.log('📸 Using actual HEMD images with live APIs');
    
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
    
    console.log('✅ Input images found:');
    console.log(`   📄 Flatlay: ${hemdFlatlayPath}`);
    console.log(`   👤 On-model: ${hemdOnModelPath}`);
    
    try {
        // Create form data for the API request
        const FormData = require('form-data');
        const form = new FormData();
        
        // Add the images
        form.append('aOnModelFile', fs.createReadStream(hemdOnModelPath));
        form.append('bFlatlayFile', fs.createReadStream(hemdFlatlayPath));
        form.append('sessionId', `test-hemd-${Date.now()}`);
        
        console.log('\n📡 Calling Ghost Mannequin API...');
        
        // Make request to local API endpoint
        const response = await fetch('http://localhost:3000/api/ghost', {
            method: 'POST',
            body: form,
            headers: {
                ...form.getHeaders()
            }
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`API request failed: ${response.status} - ${errorText}`);
        }
        
        const result = await response.json();
        
        console.log('\n🎉 Pipeline completed successfully!');
        console.log('📊 Results:');
        console.log(JSON.stringify(result, null, 2));
        
        // If we got an image URL, try to download and save it
        if (result.imageUrl) {
            console.log('\n📸 Generated ghost mannequin image:', result.imageUrl);
            
            // Save the result for easy viewing
            const resultPath = path.join(__dirname, 'hemd-ghost-mannequin-result.json');
            fs.writeFileSync(resultPath, JSON.stringify(result, null, 2));
            console.log('💾 Result saved to:', resultPath);
        }
        
    } catch (error) {
        console.error('❌ Pipeline failed:', error.message);
        
        // If it's a connection error, suggest starting the dev server
        if (error.message.includes('ECONNREFUSED') || error.message.includes('fetch failed')) {
            console.log('\n💡 Suggestion: Start the Next.js development server first:');
            console.log('   npm run dev');
            console.log('   Then run this test again.');
        }
    }
}

// Check if fetch is available (Node 18+)
if (typeof fetch === 'undefined') {
    console.log('📦 Installing node-fetch for HTTP requests...');
    const { spawn } = require('child_process');
    const install = spawn('npm', ['install', 'node-fetch', 'form-data'], { stdio: 'inherit' });
    
    install.on('close', (code) => {
        if (code === 0) {
            // Require node-fetch after installation
            global.fetch = require('node-fetch');
            testRealPipeline();
        } else {
            console.error('❌ Failed to install dependencies');
        }
    });
} else {
    testRealPipeline();
}