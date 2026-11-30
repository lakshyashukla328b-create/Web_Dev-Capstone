# SpendSmart

SpendSmart is a simple expense tracker that helps you record income and spending, set a monthly budget, and see where your money goes. It is built with HTML, CSS and basic JavaScript.

**Live demo:** https://YOUR-USERNAME.github.io/spend-smart/

## Features

- Add, edit and delete income and expense transactions
- Balance, total income and total expenses in Indian rupees (₹)
- Monthly budget with a progress bar and over-budget warnings
- Spending breakdown by category
- Filter by month, search by description, filter by type and sort
- Download all transactions as a CSV file
- Light and dark mode
- Data stays saved in the browser after a page reload
- Responsive layout for laptops and phones
- Sample data for a quick demo

## Technologies used

| Technology | Used for |
|---|---|
| HTML5 | Page structure and forms |
| CSS3 | Styling, Flexbox, Grid, variables and media queries |
| JavaScript | App logic, DOM updates and events |
| localStorage | Saving data in the browser |
| Google Fonts | Bricolage Grotesque and Figtree fonts |

## Project structure

```
spend-smart/
├── index.html    # Page structure
├── style.css     # Design and responsive layout
├── script.js     # App logic
└── README.md     # Project documentation
```

## How to run

No installation is needed.

1. Clone the repository:
   ```bash
   git clone https://github.com/YOUR-USERNAME/spend-smart.git
   ```
2. Open the `spend-smart` folder.
3. Double-click `index.html` to open it in your browser.

You can also download the project from GitHub using **Code → Download ZIP**.

## How to use

1. Choose **Income** or **Expense**.
2. Enter the description, amount, category and date, then click **Add transaction**.
3. Enter a monthly budget and click **Save budget**.
4. Use the month menu to view a particular month or all records.
5. Use **Edit** or **Delete** in the history list to change a record.
6. Click **Download CSV** to export your transactions.

## How it works

- Transactions are stored as an array of objects.
- Array methods such as `filter`, `reduce` and `sort` calculate totals and organise the list.
- `JSON.stringify` and `JSON.parse` save and read data with `localStorage`.
- The page is redrawn whenever the data or filters change.
- User input is displayed with `textContent`, so it is treated as plain text.

## Limitations

- Data is stored only in the current browser and is not synced between devices.
- Clearing browser data removes all records.
- There is no login system or database.
- One budget amount applies to every month.

## Future improvements

- User accounts with an online database
- Separate budgets for each month and category
- Charts for monthly spending trends
- Recurring transactions
- Importing records from a CSV file

## Author

**Your Name**
Web Development Capstone Project
