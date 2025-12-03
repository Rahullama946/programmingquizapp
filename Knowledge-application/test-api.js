import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

console.log('🔍 Gemini API Configuration Test\n');

const apiKey = process.env.GEMINI_API_KEY;

// Validate API key
if (!apiKey || apiKey.includes('your_api_key')) {
    console.log('❌ Invalid API key');
    process.exit(1);
}

console.log(`✅ API Key: ${apiKey.substring(0, 10)}...`);

const genAI = new GoogleGenerativeAI(apiKey);

async function testAPI() {
    console.log('\n🚀 Testing API Connection...');
    
    try {
        // Try the most basic model first
        const model = genAI.getGenerativeModel({ 
            model: "gemini-1.5-pro"
        });
        
        // Simple test
        console.log('📤 Sending request...');
        const result = await model.generateContent("Hello");
        const response = await result.response;
        const text = response.text();
        
        console.log(`✅ Success! Model: gemini-1.5-pro`);
        console.log(`📥 Response: "${text.trim()}"`);
        
        // Test question generation
        console.log('\n🧪 Testing Question Generation...');
        const questionResult = await model.generateContent(
            "Create a Python question. Format: JSON with question, options A-D, correctAnswer, explanation"
        );
        const questionResponse = await questionResult.response;
        let questionText = questionResponse.text();
        
        // Clean and parse
        questionText = questionText.replace(/```json|```/g, '').trim();
        const questionData = JSON.parse(questionText);
        
        console.log('✅ Question Generation Successful!');
        console.log(`📝 Question: ${questionData.question}`);
        console.log(`✅ Correct: ${questionData.correctAnswer}`);
        
        console.log('\n🎉 All tests passed! Your API is working correctly.');
        console.log('\n📋 Use this configuration in your solution.js:');
        console.log('   const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);');
        console.log('   const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });');
        
    } catch (error) {
        console.log(`❌ Error: ${error.message}`);
        
        // Specific error handling
        if (error.message.includes('404')) {
            console.log('\n🔧 Solution:');
            console.log('1. Make sure you enabled "Generative Language API"');
            console.log('   Go to: https://console.cloud.google.com/apis/library');
            console.log('   Search for "Generative Language API" and click ENABLE');
            console.log('\n2. Try a different model:');
            
            // Try alternative models
            const altModels = ['gemini-1.0-pro', 'gemini-pro'];
            for (const altModel of altModels) {
                try {
                    console.log(`   Testing ${altModel}...`);
                    const model = genAI.getGenerativeModel({ model: altModel });
                    const result = await model.generateContent("Hi");
                    const response = await result.response;
                    console.log(`   ✅ ${altModel} works!`);
                    break;
                } catch (e) {
                    console.log(`   ❌ ${altModel} failed`);
                }
            }
            
        } else if (error.message.includes('429')) {
            console.log('\n💰 BILLING REQUIRED:');
            console.log('1. Go to: https://console.cloud.google.com/billing');
            console.log('2. Link a billing account to your project');
            console.log('3. Add payment method (required even for free tier)');
            console.log('4. Wait 5-10 minutes after setup');
            
        } else if (error.message.includes('quota')) {
            console.log('\n📊 Quota exceeded:');
            console.log('1. Check usage: https://aistudio.google.com/app/usage');
            console.log('2. Upgrade quota: https://console.cloud.google.com/iam-admin/quotas');
            
        } else {
            console.log('\n🔗 Test API manually:');
            console.log(`curl -X POST \\`);
            console.log(`  -H "Content-Type: application/json" \\`);
            console.log(`  -d '{"contents":[{"parts":[{"text":"Hello"}]}]}' \\`);
            console.log(`  "https://generativelanguage.googleapis.com/v1/models/gemini-1.5-pro:generateContent?key=${apiKey.substring(0, 10)}..."`);
        }
    }
}

testAPI();