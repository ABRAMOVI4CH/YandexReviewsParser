# Yandex Reviews Parser (TypeScript)

TypeScript rewrite of the Python Yandex Maps reviews parser.

## Install

```bash
pnpm add ya-reviews-parser
```

For local development:

```bash
pnpm install
```

## Build

```bash
npm run build
```

## Publish

```bash
pnpm publish --access public
```

## Usage

ESM:

```js
import { YandexParser } from 'ya-reviews-parser';

(async () => {
  const id = 1234;
  const parser = new YandexParser(id);

  const allData = await parser.parse();
  console.log(allData);

  const company = await parser.parse('company');
  console.log(company);

  const reviews = await parser.parse('reviews');
  console.log(reviews);
})();
```

CJS:

```js
const { YandexParser } = require('ya-reviews-parser');

(async () => {
  const id = 1234;
  const parser = new YandexParser(id);

  const allData = await parser.parse();
  console.log(allData);

  const company = await parser.parse('company');
  console.log(company);

  const reviews = await parser.parse('reviews');
  console.log(reviews);
})();
```

## Notes

- Uses Puppeteer with headless Chrome.
- If Yandex blocks automation, consider adding a stealth plugin or custom user agent.
