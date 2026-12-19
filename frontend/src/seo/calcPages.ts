// Landing pages for the calculators: GST, EMI and loan, percentage, age, date
// difference and discount, and the savings ones: SIP, FD, RD, PPF and compound
// interest. Same rules as pages.ts: titles under ~60 characters,
// descriptions under ~155, and answers that match what the calculators do.
// Everything is worked out in the browser.

import type { ToolPageData } from './pages';

export type CalcToolId = 'gst' | 'emi' | 'percent' | 'age' | 'dates' | 'discount' | 'sip' | 'fd' | 'rd' | 'ppf' | 'compound';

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
      {
        q: 'Is GST worked out before or after a discount?',
        a: 'After. A discount shown on the invoice comes off the price first, and GST is charged on what is left. Work out the sale price with the discount calculator, then add GST to it here.',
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
        q: 'How do the interest rate and tenure change my EMI?',
        a: 'A longer tenure lowers the EMI but adds to the total interest. ₹10,00,000 at 10% is ₹13,215.07 a month over 10 years and ₹9,650.22 over 20 years, but the interest grows from about ₹5,85,809 to ₹13,16,052. Over 20 years, each 1% on the rate moves the EMI by about ₹650 to ₹670.',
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
    related: ['gst-calculator', 'sip-calculator', 'percentage-calculator', 'date-difference-calculator', 'discount-calculator'],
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
      {
        q: 'How do I increase or decrease a number by a percent?',
        a: 'Multiply the number by 1 plus the percent ÷ 100 to increase it, or by 1 minus the percent ÷ 100 to decrease it. 200 increased by 15% is 230, and decreased by 15% is 170. The last question on the page does this for you.',
      },
      { q: 'Is this calculator free?', a: 'Yes. There is no signup and no limit, and every answer is worked out in your browser.' },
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
      {
        q: 'Can I see my age in weeks or days?',
        a: 'Yes. Under your age the calculator also shows the total months, weeks and days up to the Age on date, and how long it is to your next birthday.',
      },
      { q: 'Is my date of birth saved?', a: 'No. It stays in your browser and is not sent or stored.' },
      { q: 'Is this calculator free?', a: 'Yes. There is no signup and no limit, and it works in the browser on your phone or computer.' },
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
      {
        q: 'How do I find the date a number of days from today?',
        a: 'Switch to Add or subtract days, keep today as the date or pick another, then type the number and choose days, weeks, months or years. The calculator shows the new date with its weekday.',
      },
      { q: 'Is this calculator free?', a: 'Yes. There is no signup and no limit, and the dates you pick stay in your browser.' },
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
      {
        q: 'Can I take a fixed amount off instead of a percent?',
        a: 'Yes. Switch the discount from % to Amount and type the amount off, such as 500. The calculator shows the final price and what the saving comes to as a percent of the original price.',
      },
      { q: 'Does it include tax?', a: 'No. To add GST to the price after discount, use the GST calculator.' },
      { q: 'Is this calculator free?', a: 'Yes. There is no signup and no limit, and everything is worked out in your browser.' },
    ],
    related: ['percentage-calculator', 'gst-calculator', 'emi-calculator', 'age-calculator'],
  },

  'sip-calculator': {
    calc: 'sip',
    group: 'calc',
    name: 'SIP calculator',
    title: 'SIP Calculator — Mutual Fund SIP and Lump Sum Returns | editor',
    description:
      'See what a monthly SIP or a lump sum may grow to at your expected return, with an optional yearly step-up and a year-by-year table. Free, no signup.',
    h1: 'SIP calculator',
    howTo: 'How to calculate SIP returns',
    intro: 'Work out what a monthly SIP in a mutual fund may be worth after some years, how much of that is your money and how much is returns. Switch to Lump sum for a one-time investment.',
    steps: [
      'Type how much you invest each month, the return you expect each year and for how many years.',
      'Add a yearly step-up if you plan to raise your SIP every year.',
      'Read the estimated value, what you invested and the returns, with the growth year by year.',
    ],
    benefits: [
      'The same formula mutual fund SIP calculators use',
      'Step-up SIP that raises the instalment every year',
      'Lump sum returns on the same page',
      'Year-by-year table of what you put in and what it is worth',
    ],
    faq: [
      {
        q: 'How is SIP return calculated?',
        a: 'Each instalment grows every month at the yearly return divided by 12. The total is FV = P × ((1 + i)^n − 1) ÷ i × (1 + i), where P is the monthly amount, i is the yearly return ÷ 12 ÷ 100 and n is the number of months. ₹10,000 a month at 12% for 10 years comes to about ₹23,23,391.',
      },
      {
        q: 'Are these returns guaranteed?',
        a: 'No. Mutual fund returns go up and down with the market, so the figure is an estimate at a steady return. Real results will be different, and past returns don’t promise future ones.',
      },
      {
        q: 'What is a step-up SIP?',
        a: 'A SIP whose instalment goes up by a set percent every year, usually as your income grows. With a 10% step-up, ₹10,000 a month becomes ₹11,000 a month in the second year.',
      },
      {
        q: 'Does it take tax or fund charges into account?',
        a: 'No. Use the return you expect after the fund’s expense ratio. Capital gains tax when you sell is not taken off.',
      },
      {
        q: 'How is lump sum return calculated?',
        a: 'A one-time amount grows at the yearly return once a year: FV = P × (1 + r)^t. ₹1,00,000 at 12% for 10 years is about ₹3,10,585.',
      },
      {
        q: 'Is a SIP or a lump sum better?',
        a: 'At the same steady return, a lump sum grows more, because all of it is invested for the whole time. ₹12,00,000 invested at once at 12% for 10 years comes to about ₹37,27,018, against about ₹23,23,391 for ₹10,000 a month. A SIP suits money you earn month by month, and spreading it out means you don’t invest everything just before a fall.',
      },
      { q: 'Is anything I type saved or sent?', a: 'No. Everything is worked out in your browser and nothing is stored.' },
    ],
    related: ['ppf-calculator', 'fd-calculator', 'compound-interest-calculator', 'emi-calculator'],
  },

  'fd-calculator': {
    calc: 'fd',
    group: 'calc',
    name: 'FD calculator',
    title: 'FD Calculator — Fixed Deposit Maturity and Interest | editor',
    description:
      'Find the maturity value and interest on a fixed deposit, compounded quarterly like most banks, or monthly, half-yearly or yearly. Free, no signup.',
    h1: 'FD calculator',
    howTo: 'How to calculate FD maturity',
    intro: 'Work out what a fixed deposit pays back when it matures and how much interest it earns. Interest is added every quarter, as most Indian banks do, and you can change that.',
    steps: [
      'Type the deposit amount, the bank’s interest rate and the tenure in years or months.',
      'Leave interest added quarterly, or pick how often your bank adds it.',
      'Read the maturity value, the interest earned and the effective yearly rate.',
    ],
    benefits: [
      'Quarterly compounding, as banks use for FDs that reinvest interest',
      'Tenure in years or months',
      'Effective yearly rate to compare offers',
      'Growth year by year for longer deposits',
    ],
    faq: [
      {
        q: 'How is FD interest calculated?',
        a: 'Maturity = P × (1 + r ÷ n)^(n × t), where P is the deposit, r is the yearly rate ÷ 100, n is how many times a year interest is added (4 for quarterly) and t is the tenure in years. ₹1,00,000 at 7% for 5 years, added quarterly, matures at about ₹1,41,478.',
      },
      {
        q: 'Why is my bank’s figure slightly different?',
        a: 'Banks count tenure in days and round interest each quarter, and some use simple interest for deposits shorter than six months. Their figure can differ by a few rupees.',
      },
      {
        q: 'Is TDS taken off?',
        a: 'No. The figure is before tax. Interest on an FD is taxable, and banks deduct TDS when the interest in a year goes past the limit, unless you give them a declaration that no tax is due.',
      },
      {
        q: 'What is the effective yearly rate?',
        a: 'The yearly rate that would give the same maturity if interest were added only once a year. 7% added quarterly works out to about 7.19% a year.',
      },
      {
        q: 'Which earns more, an FD or an RD?',
        a: 'At the same rate an FD earns more, because the whole amount earns interest from the first day, while an RD builds up month by month. At 7% for a year, ₹60,000 in an FD earns about ₹4,312, and ₹5,000 a month in an RD earns about ₹2,311. An RD suits saving from your monthly income.',
      },
      { q: 'Is anything saved or sent?', a: 'No. Everything is worked out in your browser.' },
    ],
    related: ['rd-calculator', 'ppf-calculator', 'compound-interest-calculator', 'sip-calculator'],
  },

  'rd-calculator': {
    calc: 'rd',
    group: 'calc',
    name: 'RD calculator',
    title: 'RD Calculator — Recurring Deposit Maturity Value | editor',
    description:
      'Find the maturity value and interest on a bank or post office recurring deposit from your monthly deposit, rate and tenure. Quarterly compounding. Free.',
    h1: 'RD calculator',
    howTo: 'How to calculate RD maturity',
    intro: 'Work out what a recurring deposit pays back when it matures, from the amount you put in every month. Interest is compounded quarterly, as banks and the post office do.',
    steps: [
      'Type your monthly deposit, the interest rate and the tenure in years or months.',
      'Read the maturity value, the total you deposit and the interest earned.',
      'For longer deposits, scroll down for the value at the end of each year.',
    ],
    benefits: [
      'Quarterly compounding on each instalment, the way RDs are worked out',
      'For bank and post office RDs',
      'Tenure in years or months',
      'Shows the total deposited next to the interest',
    ],
    faq: [
      {
        q: 'How is RD maturity calculated?',
        a: 'Every monthly instalment earns interest compounded quarterly for the months it stays in. The first one grows for the full tenure and the last for one month, and the maturity is the sum. ₹5,000 a month at 7% for 1 year matures at about ₹62,311.',
      },
      {
        q: 'What is the post office RD rate?',
        a: 'The post office 5-year RD pays 6.7% a year for October to December 2026, which is why the calculator starts at 6.7%. The government sets the rate every quarter; type your bank’s rate if you have a bank RD.',
      },
      {
        q: 'What if I miss an instalment?',
        a: 'Banks and the post office charge a small penalty for a late instalment, and the maturity will be lower. The calculator assumes every instalment is paid on time.',
      },
      {
        q: 'Which earns more, an RD or an FD?',
        a: 'At the same rate an FD earns more, because all of it earns interest from the first day. At 7% for a year, ₹5,000 a month in an RD earns about ₹2,311, while ₹60,000 put in an FD at once earns about ₹4,312. An RD lets you save the same total from your monthly income.',
      },
      { q: 'Is tax taken off?', a: 'No. The figure is before tax. Interest on a recurring deposit is taxable and banks may deduct TDS.' },
      { q: 'Is anything I type saved or sent?', a: 'No. Everything is worked out in your browser and nothing is stored.' },
    ],
    related: ['fd-calculator', 'sip-calculator', 'ppf-calculator', 'compound-interest-calculator'],
  },

  'ppf-calculator': {
    calc: 'ppf',
    group: 'calc',
    name: 'PPF calculator',
    title: 'PPF Calculator — Maturity Value at 7.1% Interest | editor',
    description:
      'Work out your PPF maturity value and interest from a yearly deposit of ₹500 to ₹1.5 lakh, over 15 years or extended by 5 at a time. Free, no signup.',
    h1: 'PPF calculator',
    howTo: 'How to calculate PPF maturity',
    intro: 'See what your Public Provident Fund account will be worth after 15 years, or after you extend it in blocks of 5 years, from the amount you put in each year.',
    steps: [
      'Type how much you deposit each financial year, from ₹500 to ₹1,50,000.',
      'Keep the current rate of 7.1% or type another rate.',
      'Pick 15 years, or a longer period if you plan to extend, and read the maturity value.',
    ],
    benefits: [
      'The current 7.1% rate filled in',
      'Extensions of 5 years at a time, up to 40 years',
      'Interest earned and balance at the end of every year',
      'Checks the ₹500 to ₹1,50,000 yearly limit',
    ],
    faq: [
      {
        q: 'How is PPF interest calculated?',
        a: 'Interest is added once a year, at the end of the financial year. The calculator assumes you deposit by 5 April so the money earns interest for the whole year. ₹1,50,000 a year at 7.1% for 15 years matures at about ₹40,68,209.',
      },
      {
        q: 'What is the PPF interest rate now?',
        a: '7.1% a year for October to December 2026. The government reviews it every quarter, so the rate can change over the life of your account.',
      },
      {
        q: 'How much can I deposit in PPF each year?',
        a: 'At least ₹500 and at most ₹1,50,000 in each financial year, across all your deposits that year, and the calculator checks this. If a year’s minimum is missed, the account is treated as discontinued until you pay the ₹500 for each missed year plus a ₹50 fee per year.',
      },
      {
        q: 'How long is PPF locked in?',
        a: 'The account matures after 15 full financial years. From the 7th financial year you can make one partial withdrawal a year, and the account can be closed early after 5 years only for reasons such as serious illness or higher education, with 1% less interest. The calculator assumes the money stays in until maturity.',
      },
      {
        q: 'Can I extend my PPF after 15 years?',
        a: 'Yes. You can extend the account in blocks of 5 years, with or without new deposits. Pick 20, 25 or more years to see the value if you keep depositing.',
      },
      {
        q: 'Is PPF interest taxed?',
        a: 'No. The interest and the maturity amount are tax free, and deposits can be claimed as a deduction if you file under the old tax regime.',
      },
      { q: 'Is anything I type saved or sent?', a: 'No. Everything is worked out in your browser and nothing is stored.' },
    ],
    related: ['sip-calculator', 'fd-calculator', 'rd-calculator', 'compound-interest-calculator'],
  },

  'compound-interest-calculator': {
    calc: 'compound',
    group: 'calc',
    name: 'Compound interest calculator',
    title: 'Compound Interest Calculator — Yearly or Monthly | editor',
    description:
      'See how money grows with compound interest added yearly, quarterly or monthly, with optional monthly additions, compared with simple interest. Free.',
    h1: 'Compound interest calculator',
    howTo: 'How to calculate compound interest',
    intro: 'Find what an amount grows to when interest is added on top of interest, how much of it is interest, and how that compares with simple interest. Add a monthly saving to see it grow faster.',
    steps: [
      'Type the starting amount, the yearly interest rate and the number of years.',
      'Pick how often interest is added, and a monthly addition if you have one.',
      'Read the final amount, the interest earned and the growth year by year.',
    ],
    benefits: [
      'Yearly, half-yearly, quarterly or monthly compounding',
      'Optional amount added every month',
      'Simple interest on the same amount for comparison',
      'Works for any currency amount',
    ],
    faq: [
      {
        q: 'What is the compound interest formula?',
        a: 'A = P × (1 + r ÷ n)^(n × t), where P is the starting amount, r is the yearly rate ÷ 100, n is how many times a year interest is added and t is the number of years. The interest is A − P.',
      },
      {
        q: 'How is it different from simple interest?',
        a: 'Simple interest is paid only on the starting amount. Compound interest is also paid on the interest already earned. ₹1,00,000 at 10% for 10 years earns ₹1,00,000 in simple interest but about ₹1,59,374 compounded yearly.',
      },
      {
        q: 'Does adding interest more often make a difference?',
        a: 'A little. At 10% a year, interest added monthly works out to about 10.47% a year, against 10% when it is added once a year.',
      },
      {
        q: 'When is the monthly addition paid in?',
        a: 'At the end of each month, so it starts earning interest from the next month.',
      },
      {
        q: 'Is the result exact?',
        a: 'It is exact for a rate that stays the same for the whole time. Real savings and investments can change their rate or return, and tax is not taken off, so treat the figure as an estimate.',
      },
      { q: 'Is this calculator free?', a: 'Yes. There is no signup and no limit, and everything is worked out in your browser.' },
    ],
    related: ['sip-calculator', 'fd-calculator', 'emi-calculator', 'percentage-calculator'],
  },
};

export const calcToolPages: Record<string, ToolPageData> = Object.fromEntries(
  Object.entries(pages).map(([slug, p]) => [slug, { ...p, slug, kind: 'calc' as const }]),
);
