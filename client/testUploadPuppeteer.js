import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  
  try {
    console.log('Navigating to login...');
    await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle0' });
    
    // Log in
    await page.type('input[type="email"]', 'test_upload@example.com');
    await page.type('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    
    console.log('Waiting for login to complete...');
    await page.waitForNavigation({ waitUntil: 'networkidle0' });
    
    console.log('Navigating to profile...');
    await page.goto('http://localhost:5173/profile', { waitUntil: 'networkidle0' });
    
    console.log('Uploading file...');
    // Find the file input
    const fileInput = await page.$('input[type="file"]');
    if (!fileInput) {
      console.error('File input not found!');
      await page.screenshot({ path: 'error-no-input.png' });
      process.exit(1);
    }
    
    await fileInput.uploadFile('../server/test_resume.pdf');
    
    // Wait for upload progress or toast
    console.log('Waiting for response...');
    await page.waitForTimeout(3000); // Wait for API
    
    await page.screenshot({ path: 'upload-result.png' });
    console.log('Screenshot saved to upload-result.png');
    
  } catch (err) {
    console.error('Error during puppeteer test:', err);
    await page.screenshot({ path: 'puppeteer-error.png' });
  } finally {
    await browser.close();
  }
})();
