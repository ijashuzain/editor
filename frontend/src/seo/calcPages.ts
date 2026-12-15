// Landing pages for the calculators: GST, EMI and loan, percentage, age, date
// difference and discount. Same rules as pages.ts: titles under ~60 characters,
// descriptions under ~155, and answers that match what the calculators do.
// Everything is worked out in the browser.

import type { ToolPageData } from './pages';

export type CalcToolId = 'gst' | 'emi' | 'percent' | 'age' | 'dates' | 'discount';

type Page = Omit<ToolPageData, 'slug' | 'kind'> & { calc: CalcToolId };

const pages: Record<string, Page> = {
  'gst-calculator': {
    calc: 'gst',
    group: 'calc',
    name: 'GST calculator',
    title: 'GST Calculator India — Add or Remove GST Online | editor',
    description:
      'Add GST to a price or take it out of an inclusive price, at 5%, 18%, 40% or any rate. See the CGST, SGST or IGST split instantly. Free, no signup.',
    h1: 'GST calculator',
    howTo: 'How to calculate GST',
    intro: 'Add GST to a price, or work out the price before GST from a bill that already includes it. See the CGST and SGST split, or IGST for a sale to another state.',
    steps: [
      'Choose Add GST for a price before tax, or Remove GST for a price that already includes it.',
      'Type the amount and pick the rate: 5%, 18%, 40% or another rate.',
      'Choose within the state or to another state, and read the tax and the total.',
    ],
    benefits: [
      'The current 5%, 18% and 40% rates one tap away, and any other rate you type',
      'CGST and SGST shown separately, or IGST for sales between states',
      'Amounts in Indian grouping, like ₹1,25,000',
      'Works on your phone, with nothing sent anywhere',
    ],
    faq: [
      {
        q: 'How do I add GST to a price?',
        a: 'Multiply the price by the rate and divide by 100 to get the GST, then add it to the price. At 18%, ₹1,000 has ₹180 GST, so the price with GST is ₹1,180.',
      },
      {
        q: 'How do I remove GST from a price that includes it?',
        a: 'Divide the price by 1 plus the rate. At 18%, ₹1,180 ÷ 1.18 = ₹1,000 before GST, and the GST is the ₹180 left over. Taking 18% off ₹1,180 would be wrong, because the tax was charged on ₹1,000, not ₹1,180.',
      },
      {
        q: 'What are the GST rates now?',
        a: 'Since 22 September 2025 most goods and services are taxed at 5% or 18%, with a special 40% rate for luxury and sin goods, and some essentials are exempt. A few items have other rates, so choose Other and type the rate when yours isn’t listed. Check the rate for your item with your accountant or the CBIC notifications.',
      },
      {
        q: 'What is the difference between CGST, SGST and IGST?',
        a: 'For a sale within one state, the GST is split equally into CGST for the central government and SGST for the state, so 18% is 9% + 9%. For a sale to another state, the full rate is charged as IGST.',
      },
      { q: 'Is this calculator free?', a: 'Yes. There is no signup and no limit, and everything is worked out in your browser.' },
    ],
    related: ['discount-calculator', 'percentage-calculator', 'emi-calculator', 'unit-converter'],
  },

  'emi-calculator': {
    calc: 'emi',
    group: 'calc',
    name: 'EMI calculator',
    title: 'EMI Calculator — Home, Car and Personal Loan EMI | editor',
    description:
      'Work out the monthly EMI for any loan, the total interest and a year-by-year repayment schedule. Or see how much you can borrow for an EMI you can pay.',
    h1: 'EMI and loan calculator',
    howTo: 'How to calculate your EMI',
    intro: 'Find the monthly instalment for a home, car or personal loan, how much interest you pay in total, and how the balance falls each year. Or start from the EMI you can afford.',
    steps: [
      'Type the loan amount, the yearly interest rate and the tenure in years or months.',
      'Read the monthly EMI, the total interest and the total you will pay.',
      'Scroll down for the repayment schedule by year, or every month.',
    ],
    benefits: [
      'The reducing balance method banks use for home, car and personal loans',
      'Shows how much of what you pay goes to interest',
      'Works backwards from an EMI to the loan you can get',
      'Full schedule by year or by month',
    ],
    faq: [
      {
        q: 'How is EMI calculated?',
        a: 'EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), where P is the loan amount, r is the yearly rate divided by 12 and by 100, and n is the number of months. For ₹10,00,000 at 10% for 20 years, the EMI is ₹9,650.22.',
      },
      {
        q: 'Why is most of my early EMI interest?',
        a: 'Interest is charged each month on what you still owe. At the start you owe the most, so more of each EMI goes to interest; as the balance falls, more of it goes to the loan itself.',
      },
      {
        q: 'Does this include processing fees or insurance?',
        a: 'No. It shows the EMI and interest only. Your bank may add processing fees, insurance or other charges, and its EMI can differ slightly because of rounding or the date the loan starts.',
      },
      {
        q: 'How much can I borrow?',
        a: 'Choose Loan I can get and type the EMI you can pay each month, the interest rate and the tenure. The calculator works out the loan amount that EMI repays.',
      },
      { q: 'Is my loan information saved?', a: 'No. Everything is worked out in your browser and nothing is sent or stored.' },
    ],
    related: ['gst-calculator', 'percentage-calculator', 'date-difference-calculator', 'discount-calculator'],
  },

  'percentage-calculator': {
    calc: 'percent',
    group: 'calc',
    name: 'Percentage calculator',
    title: 'Percentage Calculator — % of a Number, % Change | editor',
    description:
      'Find a percent of a number, what percent one number is of another, the percentage increase or decrease, and more. Answers as you type. Free, no signup.',
    h1: 'Percentage calculator',
    howTo: 'How to work out a percentage',
    intro: 'Answer the everyday percentage questions as you type: a percent of a number, what percent one number is of another, the change between two numbers, and more.',
    steps: ['Find the question you want answered.', 'Type your numbers into its boxes.', 'Read the answer under it, or copy it.'],
    benefits: [
      'Five common questions on one page, each answered as you type',
      'Shows whether a change is an increase or a decrease',
      'Accepts numbers with commas, like 1,25,000',
      'Copy any answer with one tap',
    ],
    faq: [
      { q: 'How do I find a percentage of a number?', a: 'Multiply the number by the percentage and divide by 100. 15% of 200 is 200 × 15 ÷ 100 = 30.' },
      {
        q: 'How do I work out the percentage change?',
        a: 'Take the new number away from the old one, divide by the old number and multiply by 100. From 80 to 100 is (100 − 80) ÷ 80 × 100 = a 25% increase.',
      },
      {
        q: 'Why isn’t a 10% rise followed by a 10% fall back to where I started?',
        a: 'Because the fall is taken from the bigger number. 100 plus 10% is 110, and 110 minus 10% is 99.',
      },
      { q: 'How do I find the whole when I know a part and its percent?', a: 'Divide the part by the percent and multiply by 100. If 30 is 15% of a number, the number is 30 ÷ 15 × 100 = 200.' },
    ],
    related: ['discount-calculator', 'gst-calculator', 'emi-calculator', 'unit-converter'],
  },

  'age-calculator': {
    calc: 'age',
    group: 'calc',
    name: 'Age calculator',
    title: 'Age Calculator — Exact Age in Years, Months, Days | editor',
    description:
      'Work out your exact age in years, months and days from your date of birth, on today or any date. Also in weeks and days, with your next birthday.',
    h1: 'Age calculator',
    howTo: 'How to calculate your age',
    intro: 'Find your exact age in years, months and days from your date of birth, on today or any other date, with totals in months, weeks and days and a countdown to your next birthday.',
    steps: ['Pick your date of birth.', 'Leave the second date as today, or pick another date.', 'Read your age, the totals and your next birthday.'],
    benefits: [
      'Exact years, months and days, counted the way people count ages',
      'Age on any date, such as an exam or job application cut-off date',
      'Totals in months, weeks and days',
      'Handles leap years and 29 February birthdays',
    ],
    faq: [
      {
        q: 'How is age counted in years, months and days?',
        a: 'Whole months are counted from your birthday first, then the days left over. Someone born on 31 January is 1 month and 1 day old on 1 March, because 28 February is the last day of the month after their birth.',
      },
      {
        q: 'Can I find my age on a particular date?',
        a: 'Yes. Change the Age on date to the date you need, such as the cut-off date on a form, and the calculator shows your age on that day.',
      },
      {
        q: 'What if I was born on 29 February?',
        a: 'Leap years are counted correctly. In years without a 29 February, the next birthday shown is 28 February.',
      },
      { q: 'Is my date of birth saved?', a: 'No. It stays in your browser and is not sent or stored.' },
    ],
    related: ['date-difference-calculator', 'percentage-calculator', 'pomodoro-timer', 'unit-converter'],
  },

  'date-difference-calculator': {
    calc: 'dates',
    group: 'calc',
    name: 'Date difference',
    title: 'Days Between Dates Calculator — Date Difference | editor',
    description:
      'Count the days, weeks, months and working days between two dates, or add and subtract days, weeks, months or years from a date. Free, no signup.',
    h1: 'Date difference calculator',
    howTo: 'How to count the days between two dates',
    intro: 'Count the days between two dates, in years, months and days, weeks and working days. Or add or subtract days, weeks, months or years to find a date.',
    steps: [
      'Pick a start date and an end date.',
      'Tick Count the end date too if both days should be included.',
      'Read the days, weeks and working days, or switch to Add or subtract days.',
    ],
    benefits: [
      'Total days, years months and days, and weeks',
      'Working days from Monday to Friday',
      'Add or subtract days, weeks, months or years from any date',
      'Leap years and month lengths are counted exactly',
    ],
    faq: [
      {
        q: 'Does the count include the start and end dates?',
        a: 'By default it counts the days from the start date up to the end date, so 1 to 2 January is 1 day. Tick Count the end date too to include both days, which makes it 2 days.',
      },
      {
        q: 'Are public holidays left out of working days?',
        a: 'No. Working days are Monday to Friday. Take away any public holidays in your area yourself.',
      },
      {
        q: 'What happens when I add a month to 31 January?',
        a: 'You get the last day of February, 28 or 29 February, because February has no 31st. Adding a year to 29 February gives 28 February in years that aren’t leap years.',
      },
      { q: 'Can the end date be before the start date?', a: 'Yes. The calculator counts between the two dates either way round and tells you the end date is earlier.' },
    ],
    related: ['age-calculator', 'pomodoro-timer', 'emi-calculator', 'percentage-calculator'],
  },

  'discount-calculator': {
    calc: 'discount',
    group: 'calc',
    name: 'Discount calculator',
    title: 'Discount Calculator — Sale Price and Savings | editor',
    description:
      'Find the price after a discount and how much you save, with an extra discount on top. Or work out the discount percent from two prices. Free, no signup.',
    h1: 'Discount calculator',
    howTo: 'How to calculate a discount',
    intro: 'See the price after a discount and how much you save, including an extra discount on top of a sale. Or find the discount percent from the original and sale prices.',
    steps: ['Type the original price.', 'Type the discount as a percent or as an amount off, and an extra discount if there is one.', 'Read the final price and how much you save.'],
    benefits: [
      'Percent off or a fixed amount off',
      'Extra discounts stacked the way shops apply them',
      'Works backwards from a sale price to the discount',
      'Works in any currency',
    ],
    faq: [
      { q: 'How do I calculate a discount?', a: 'Multiply the price by the discount and divide by 100 to get the saving, then take it off the price. 20% off ₹2,499 saves ₹499.80, so you pay ₹1,999.20.' },
      {
        q: 'Is 50% off plus an extra 10% the same as 60% off?',
        a: 'No. The extra 10% comes off the already reduced price. On ₹1,000, 50% off is ₹500, and an extra 10% off that is ₹450, which is 55% off in total.',
      },
      {
        q: 'How do I find the discount percent from two prices?',
        a: 'Choose Find the discount and type both prices. It takes the sale price from the original, divides by the original and multiplies by 100. From ₹1,200 to ₹900 is 25% off.',
      },
      { q: 'Does it include tax?', a: 'No. To add GST to the price after discount, use the GST calculator.' },
    ],
    related: ['percentage-calculator', 'gst-calculator', 'emi-calculator', 'age-calculator'],
  },
};

export const calcToolPages: Record<string, ToolPageData> = Object.fromEntries(
  Object.entries(pages).map(([slug, p]) => [slug, { ...p, slug, kind: 'calc' as const }]),
);
