import puppeteer from 'puppeteer';

const LAUNCH_OPTIONS = {
  headless: 'new',
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-accelerated-2d-canvas',
    '--disable-gpu',
    '--window-size=1920x1080',
  ],
};

export const fetchCodeChefStats = async (username) => {
  if (!username) throw new Error('CodeChef username is required');

  let browser;
  try {
    browser = await puppeteer.launch(LAUNCH_OPTIONS);
    const page = await browser.newPage();

    // 1. Block heavy assets to speed up loading
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const type = req.resourceType();
      if (['image', 'stylesheet', 'font', 'media'].includes(type)) {
        req.abort();
      } else {
        req.continue();
      }
    });

    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    // 2. Load the page quickly (domcontentloaded is faster than networkidle)
    await page.goto(`https://www.codechef.com/users/${username}`, {
      waitUntil: 'domcontentloaded',
      timeout: 15000,
    });

    const notFound = await page.$('.not-found-body');
    if (notFound) throw new Error(`CodeChef user "${username}" not found`);

    const data = await page.evaluate(() => {
      const getText = (selector) => {
        const el = document.querySelector(selector);
        return el ? el.textContent.trim() : '';
      };

      const stars = document.querySelectorAll('.rating-star.filled').length;
      
      const ratingText = getText('.rating-number');
      const currentRating = parseInt(ratingText.replace(/\D/g, ''), 10) || 0;
      
      const highestText = getText('.rating-header small');
      const highestRating = parseInt(highestText.replace(/\D/g, ''), 10) || 0;

      const rankElements = document.querySelectorAll('.rating-ranks li');
      let globalRank = 0;
      let countryRank = 0;
      rankElements.forEach((el) => {
        const text = el.textContent.toLowerCase();
        const numMatch = el.querySelector('a')?.textContent.match(/\d+/);
        const num = numMatch ? parseInt(numMatch[0], 10) : 0;
        if (text.includes('global')) globalRank = num;
        if (text.includes('country')) countryRank = num;
      });

      const contestRows = document.querySelectorAll('.contest-participated-count table tbody tr').length;

      // 3. Fix Problems Solved extraction (search all headers for "Fully Solved")
      let problemsSolved = 0;
      const headers = document.querySelectorAll('h3, h5, div');
      for (const el of headers) {
        const txt = el.textContent.trim();
        if (txt.includes('Fully Solved') || txt.includes('Total Problems Solved')) {
          const match = txt.match(/\d+/);
          if (match) {
            problemsSolved = parseInt(match[0], 10);
            break;
          }
          // If the number is in the next sibling element
          const nextText = el.nextElementSibling?.textContent.trim() || '';
          const nextMatch = nextText.match(/^\d+$/);
          if (nextMatch) {
            problemsSolved = parseInt(nextMatch[0], 10);
            break;
          }
        }
      }

      // Fallback to older selector if above fails
      if (!problemsSolved) {
        const problemText = getText('.problems-solved h3') || getText('.rating-data-section h3:last-of-type');
        problemsSolved = parseInt(problemText.replace(/\D/g, ''), 10) || 0;
      }

      return {
        stars,
        currentRating,
        highestRating,
        globalRank,
        countryRank,
        contestsGiven: contestRows,
        problemsSolved,
      };
    });

    return data;
  } catch (err) {
    throw new Error(`CodeChef scraping failed: ${err.message}`);
  } finally {
    if (browser) await browser.close();
  }
};

export default { fetchCodeChefStats };
