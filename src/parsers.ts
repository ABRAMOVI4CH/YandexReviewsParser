import type { ElementHandle, Page } from 'puppeteer';
import { listToNum, formatRating, formDate, getCountStar } from './helpers';
import { createReview, createInfo, type Info, type Review } from './storage';

type RootHandle = Page | ElementHandle<Node>;

type ParseResult = {
  company_info?: Info;
  company_reviews?: Review[];
  error?: string;
};

const isElementHandle = (root: RootHandle): root is ElementHandle<Node> =>
  Boolean(root && typeof (root as ElementHandle<Node>).asElement === 'function' &&
    (root as ElementHandle<Node>).asElement() !== null);

const getTextFromXPath = async (root: RootHandle, xpath: string): Promise<string | null> => {
  if (isElementHandle(root)) {
    return root.evaluate((el: Node, xp: string) => {
      const doc = el.ownerDocument || document;
      const result = doc.evaluate(xp, el, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
      const node = result.singleNodeValue;
      const text = node ? node.textContent : null;
      return text ? text.trim() : null;
    }, xpath);
  }
  return root.evaluate((xp: string) => {
    const result = document.evaluate(xp, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
    const node = result.singleNodeValue;
    const text = node ? node.textContent : null;
    return text ? text.trim() : null;
  }, xpath);
};

const getAttributeFromXPath = async (
  root: RootHandle,
  xpath: string,
  attr: string
): Promise<string | null> => {
  if (isElementHandle(root)) {
    return root.evaluate((el: Node, xp: string, name: string) => {
      const doc = el.ownerDocument || document;
      const result = doc.evaluate(xp, el, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
      const node = result.singleNodeValue as Element | null;
      if (!node) {
        return null;
      }
      const value = node.getAttribute(name);
      return value === null ? null : value;
    }, xpath, attr);
  }
  return root.evaluate((xp: string, name: string) => {
    const result = document.evaluate(xp, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
    const node = result.singleNodeValue as Element | null;
    if (!node) {
      return null;
    }
    const value = node.getAttribute(name);
    return value === null ? null : value;
  }, xpath, attr);
};

const getTextsFromXPath = async (root: RootHandle, xpath: string): Promise<string[]> => {
  if (isElementHandle(root)) {
    return root.evaluate((el: Node, xp: string) => {
      const doc = el.ownerDocument || document;
      const result = doc.evaluate(xp, el, null, XPathResult.ORDERED_NODE_ITERATOR_TYPE, null);
      const values: string[] = [];
      let node = result.iterateNext();
      while (node) {
        if (node.textContent) {
          values.push(node.textContent.trim());
        }
        node = result.iterateNext();
      }
      return values;
    }, xpath);
  }
  return root.evaluate((xp: string) => {
    const result = document.evaluate(xp, document, null, XPathResult.ORDERED_NODE_ITERATOR_TYPE, null);
    const values: string[] = [];
    let node = result.iterateNext();
    while (node) {
      if (node.textContent) {
        values.push(node.textContent.trim());
      }
      node = result.iterateNext();
    }
    return values;
  }, xpath);
};

const getClassNamesFromXPath = async (root: RootHandle, xpath: string): Promise<string[]> => {
  if (isElementHandle(root)) {
    return root.evaluate((el: Node, xp: string) => {
      const doc = el.ownerDocument || document;
      const result = doc.evaluate(xp, el, null, XPathResult.ORDERED_NODE_ITERATOR_TYPE, null);
      const values: string[] = [];
      let node = result.iterateNext() as Element | null;
      while (node) {
        values.push(node.getAttribute('class') || '');
        node = result.iterateNext() as Element | null;
      }
      return values;
    }, xpath);
  }
  return root.evaluate((xp: string) => {
    const result = document.evaluate(xp, document, null, XPathResult.ORDERED_NODE_ITERATOR_TYPE, null);
    const values: string[] = [];
    let node = result.iterateNext() as Element | null;
    while (node) {
      values.push(node.getAttribute('class') || '');
      node = result.iterateNext() as Element | null;
    }
    return values;
  }, xpath);
};

export class Parser {
  page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async delay(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  async scrollToBottom(elem: ElementHandle<Element>): Promise<void> {
    await elem.evaluate((el: Element) => el.scrollIntoView());
    await this.delay(1000);
    const elements = await this.page.$$('.business-reviews-card-view__review');
    if (!elements || elements.length === 0) {
      return;
    }
    const newElem = elements[elements.length - 1];
    const isSame = await this.page.evaluate((a: Element, b: Element) => a === b, elem, newElem);
    if (isSame) {
      return;
    }
    await this.scrollToBottom(newElem);
  }

  async getDataItem(elem: ElementHandle<Element>): Promise<Review> {
    const name = await getTextFromXPath(elem, ".//span[@itemprop='name']");

    const iconStyle = await getAttributeFromXPath(
      elem,
      ".//div[@class='user-icon-view__icon']",
      'style'
    );
    let iconHref: string | null = null;
    if (iconStyle) {
      const match = iconStyle.match(/url\(["']?(.*?)["']?\)/) || iconStyle.match(/"(.*?)"/);
      if (match) {
        iconHref = match[1];
      }
    }

    const date = await getAttributeFromXPath(elem, ".//meta[@itemprop='datePublished']", 'content');
    const text = await getTextFromXPath(
      elem,
      ".//div[contains(@class, 'business-review-view__body') and @itemprop='reviewBody']"
    );

    const starClasses = await getClassNamesFromXPath(
      elem,
      ".//div[@class='business-rating-badge-view__stars _spacing_normal']/span"
    );
    const stars = getCountStar(starClasses);

    let answer: string | null = null;
    const answerButton = await elem.$('.business-review-view__comment-expand');
    if (answerButton) {
      await answerButton.click();
      await this.delay(300);
      const answerText = await getTextFromXPath(elem, ".//div[@class='business-review-comment-content__bubble']");
      answer = answerText || null;
    }

    return createReview({
      name,
      iconHref,
      date: date ? formDate(date) : null,
      text,
      stars,
      answer,
    });
  }

  async getDataCampaign(): Promise<Info> {
    const name = await getTextFromXPath(this.page, ".//h1[@class='orgpage-header-view__header']");
    const address = await getTextFromXPath(
      this.page,
      ".//a[contains(@class, 'business-contacts-view__address-link')]"
    );

    let rating = 0;
    let countRating = 0;
    let stars = 0;

    const ratingBlockHandle = await this.page.evaluateHandle(() =>
      document.querySelector('.business-summary-rating-badge-view__rating-and-stars')
    );
    const ratingBlock = ratingBlockHandle.asElement();

    if (ratingBlock) {
      const ratingParts = await getTextsFromXPath(
        ratingBlock,
        ".//div[@class='business-summary-rating-badge-view__rating']/span[contains(@class, 'business-summary-rating-badge-view__rating-text')]"
      );
      rating = formatRating(ratingParts);

      const countRatingText = await getTextFromXPath(
        ratingBlock,
        ".//div[@class='business-summary-rating-badge-view__rating-count']/span[@class='business-rating-amount-view _summary']"
      );
      if (countRatingText) {
        countRating = listToNum([countRatingText]);
      }

      const starClasses = await getClassNamesFromXPath(
        ratingBlock,
        ".//div[@class='business-rating-badge-view__stars _spacing_normal']/span"
      );
      stars = getCountStar(starClasses);
    }
    await ratingBlockHandle.dispose();

    return createInfo({
      name,
      address,
      rating,
      countRating,
      stars,
    });
  }

  async getDataReviews(): Promise<Review[]> {
    const reviews: Review[] = [];
    let elements = await this.page.$$('.business-reviews-card-view__review');
    if (elements.length > 1) {
      await this.scrollToBottom(elements[elements.length - 1]);
      elements = await this.page.$$('.business-reviews-card-view__review');
      for (const elem of elements) {
        reviews.push(await this.getDataItem(elem));
      }
    }
    return reviews;
  }

  async isInstancePage(): Promise<boolean> {
    const name = await getTextFromXPath(this.page, ".//h1[@class='orgpage-header-view__header']");
    return Boolean(name);
  }

  async parseAllData(): Promise<ParseResult> {
    if (!(await this.isInstancePage())) {
      return { error: 'Страница не найдена' };
    }
    return {
      company_info: await this.getDataCampaign(),
      company_reviews: await this.getDataReviews(),
    };
  }

  async parseReviews(): Promise<ParseResult> {
    if (!(await this.isInstancePage())) {
      return { error: 'Страница не найдена' };
    }
    return { company_reviews: await this.getDataReviews() };
  }

  async parseCompanyInfo(): Promise<ParseResult> {
    if (!(await this.isInstancePage())) {
      return { error: 'Страница не найдена' };
    }
    return { company_info: await this.getDataCampaign() };
  }
}
