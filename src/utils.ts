import puppeteer, { type Browser, type Page } from 'puppeteer';
import { Parser } from './parsers';
import type { Info, Review } from './storage';

type ParseResult = {
  company_info?: Info;
  company_reviews?: Review[];
  error?: string;
};

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export class YandexParser {
  idYandex: number;

  constructor(idYandex: number) {
    this.idYandex = idYandex;
  }

  async openPage(): Promise<{ browser: Browser; parser: Parser; page: Page }> {
    const url = `https://yandex.ru/maps/org/${this.idYandex}/reviews/`;
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    });
    const page = await browser.newPage();
    const parser = new Parser(page);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    return { browser, parser, page };
  }

  async parse(typeParse: 'default' | 'company' | 'reviews' = 'default'): Promise<ParseResult> {
    let result: ParseResult = {};
    const { browser, parser, page } = await this.openPage();
    await delay(4000);
    try {
      if (typeParse === 'default') {
        result = await parser.parseAllData();
      }
      if (typeParse === 'company') {
        result = await parser.parseCompanyInfo();
      }
      if (typeParse === 'reviews') {
        result = await parser.parseReviews();
      }
    } catch (error) {
      console.error(error);
      return result;
    } finally {
      await browser.close();
    }
    return result;
  }
}
