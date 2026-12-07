// ===== Categories =====
const CATEGORIES = {
  expense: ["Food", "Travel", "Shopping", "Bills", "Education", "Health", "Entertainment", "Other"],
  income: ["Pocket money", "Salary", "Freelance", "Gift", "Other"]
};

// Icon and colour for every category (used in the chart and history list)
const CATEGORY_META = {
  "Food":          { icon: "🍔", color: "#e8833a" },
  "Travel":        { icon: "🚌", color: "#2f80c9" },
  "Shopping":      { icon: "🛍️", color: "#c2478f" },
  "Bills":         { icon: "💡", color: "#d4a017" },
  "Education":     { icon: "📚", color: "#6a5acd" },
  "Health":        { icon: "💊", color: "#2eaa7a" },
  "Entertainment": { icon: "🎬", color: "#d6455d" },
  "Other":         { icon: "📦", color: "#7b8a8e" },
  "Pocket money":  { icon: "💰", color: "#2eaa7a" },
  "Salary":        { icon: "💼", color: "#2f80c9" },
  "Freelance":     { icon: "💻", color: "#6a5acd" },
  "Gift":          { icon: "🎁", color: "#c2478f" }
};

// ===== Saving and loading (localStorage) =====
function load(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (error) {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    showToast("Could not save. Browser storage is blocked or full.");
  }
}

// ===== App data =====
let transactions = load("spendsmart-transactions", []);
let budget = load("spendsmart-budget", 0);
let editingId = null; // id of the transaction being edited

// ===== Page elements =====
const $ = (id) => document.getElementById(id);

const form = $("transactionForm");
const descriptionInput = $("description");
const amountInput = $("amount");
const categorySelect = $("category");
const dateInput = $("date");
const monthSelect = $("monthSelect");

// ===== Helper functions =====
function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: value % 1 === 0 ? 0 : 2
  }).format(value);
}

// Today's date as YYYY-MM-DD in the user's own time zone
function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatDate(date) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric"
  });
}

function formatMonth(month) {
  return new Date(month + "-01T00:00:00").toLocaleDateString("en-IN", {
    month: "long", year: "numeric"
  });
}

// Add amounts in paise (whole numbers) to avoid decimal errors
function total(list) {
  return list.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100;
}

function selectedType() {
  return form.querySelector('input[name="type"]:checked').value;
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text; // textContent keeps user input safe
  return element;
}

function metaFor(category) {
  return CATEGORY_META[category] || CATEGORY_META.Other;
}

let toastTimer;
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

// ===== Drawing the page =====
function render() {
  renderMonthOptions();

  const month = monthSelect.value;
  const visible = month === "all"
    ? transactions
    : transactions.filter((item) => item.date.startsWith(month));

  renderSummary(visible);
  renderStats(visible, month);
  renderBudget();
  renderCategories(visible);
  renderTrend();
  renderHistory(visible);
}

function renderMonthOptions() {
  const current = monthSelect.value || today().slice(0, 7);
  const months = new Set(transactions.map((item) => item.date.slice(0, 7)));
  months.add(today().slice(0, 7));
  if (current !== "all") months.add(current);

  monthSelect.innerHTML = "";
  [...months].sort().reverse().forEach((month) => {
    monthSelect.add(new Option(formatMonth(month), month));
  });
  monthSelect.add(new Option("All time", "all"));
  monthSelect.value = current;
}

// The balance number counts up smoothly when it changes
let shownBalance = 0;
let balanceFrame;
function animateBalance(target) {
  const element = $("balance");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  cancelAnimationFrame(balanceFrame);

  if (reduceMotion || shownBalance === target) {
    shownBalance = target;
    element.textContent = formatMoney(target);
    return;
  }

  const start = shownBalance;
  const startTime = performance.now();

  function step(now) {
    const progress = Math.min((now - startTime) / 500, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    shownBalance = start + (target - start) * eased;
    element.textContent = progress < 1 ? formatMoney(Math.round(shownBalance)) : formatMoney(target);
    if (progress < 1) balanceFrame = requestAnimationFrame(step);
    else shownBalance = target;
  }
  balanceFrame = requestAnimationFrame(step);
}

function renderSummary(list) {
  const income = total(list.filter((item) => item.type === "income"));
  const expense = total(list.filter((item) => item.type === "expense"));
  const balance = Math.round((income - expense) * 100) / 100;

  $("totalIncome").textContent = formatMoney(income);
  $("totalExpense").textContent = formatMoney(expense);
  animateBalance(balance);
  $("balance").classList.toggle("negative", balance < 0);
}

function renderStats(list, month) {
  const income = total(list.filter((item) => item.type === "income"));
  const expenses = list.filter((item) => item.type === "expense");
  const spent = total(expenses);

  // Savings rate = (income - expenses) / income
  $("statSavings").textContent = income > 0
    ? Math.round(((income - spent) / income) * 100) + "%"
    : "–";

  // Average spend per day (not shown for "All time")
  let daily = "–";
  if (month !== "all" && spent > 0) {
    const [year, number] = month.split("-").map(Number);
    const days = month === today().slice(0, 7)
      ? Number(today().slice(8))
      : new Date(year, number, 0).getDate();
    daily = formatMoney(Math.round(spent / days));
  }
  $("statDaily").textContent = daily;

  // Category with the highest spending
  let top = "–";
  let topSum = 0;
  CATEGORIES.expense.forEach((name) => {
    const sum = total(expenses.filter((item) => item.category === name));
    if (sum > topSum) {
      topSum = sum;
      top = `${metaFor(name).icon} ${name}`;
    }
  });
  $("statTop").textContent = top;

  $("statCount").textContent = list.length;
}

function renderBudget() {
  // For "All time" we show the budget for the current month
  const month = monthSelect.value === "all" ? today().slice(0, 7) : monthSelect.value;
  const spent = total(transactions.filter(
    (item) => item.type === "expense" && item.date.startsWith(month)
  ));

  const percent = budget ? Math.min((spent / budget) * 100, 100) : 0;
  const fill = $("budgetFill");
  fill.style.width = percent + "%";
  fill.className = budget && spent > budget ? "over" : percent >= 80 ? "warning" : "";
  $("budgetMeter").setAttribute("aria-valuenow", Math.round(percent));

  const left = Math.round((budget - spent) * 100) / 100;
  let message = "Set a budget to track your monthly spending.";
  if (budget && left >= 0) {
    message = `${formatMoney(spent)} of ${formatMoney(budget)} spent in ${formatMonth(month)}. ${formatMoney(left)} left.`;
    if (percent >= 80) message += " You are close to your limit.";
  } else if (budget) {
    message = `Over budget by ${formatMoney(-left)} in ${formatMonth(month)}.`;
  }
  $("budgetMessage").textContent = message;
}

// Doughnut chart + legend for spending by category
function renderCategories(list) {
  const expenses = list.filter((item) => item.type === "expense");
  const allSpent = total(expenses);
  const container = $("categoryList");
  const svg = $("donut");
  const svgNS = "http://www.w3.org/2000/svg";

  container.innerHTML = "";
  svg.innerHTML = "";
  $("donutTotal").textContent = formatMoney(allSpent);

  // grey ring that is always visible behind the coloured parts
  const track = document.createElementNS(svgNS, "circle");
  track.setAttribute("class", "donut-track");
  track.setAttribute("cx", "21");
  track.setAttribute("cy", "21");
  track.setAttribute("r", "15.9155");
  track.setAttribute("fill", "none");
  track.setAttribute("stroke-width", "5");
  svg.append(track);

  if (expenses.length === 0) {
    container.append(createElement("li", "muted", "No expenses yet for this period."));
    svg.setAttribute("aria-label", "No spending yet");
    return;
  }

  const groups = CATEGORIES.expense
    .map((name) => ({ name, sum: total(expenses.filter((item) => item.category === name)) }))
    .filter((group) => group.sum > 0)
    .sort((a, b) => b.sum - a.sum);

  let used = 0; // how much of the ring is already drawn (0 to 100)
  const summary = [];

  groups.forEach((group) => {
    const percent = (group.sum / allSpent) * 100;
    const color = metaFor(group.name).color;

    // The circle has a length of 100, so the percentage is the dash length
    const gap = groups.length > 1 ? 0.6 : 0;
    const segment = document.createElementNS(svgNS, "circle");
    segment.setAttribute("class", "donut-segment");
    segment.setAttribute("cx", "21");
    segment.setAttribute("cy", "21");
    segment.setAttribute("r", "15.9155");
    segment.setAttribute("fill", "none");
    segment.setAttribute("stroke", color);
    segment.setAttribute("stroke-width", "5");
    segment.setAttribute("stroke-dasharray", `${Math.max(percent - gap, 0.1)} ${100 - percent + gap}`);
    segment.setAttribute("stroke-dashoffset", String(25 - used)); // start at the top
    svg.append(segment);
    used += percent;

    const li = createElement("li");
    const dot = createElement("i", "dot");
    dot.style.background = color;
    li.append(
      dot,
      createElement("span", "", group.name),
      createElement("span", "cat-amount", `${formatMoney(group.sum)} · ${Math.round(percent)}%`)
    );
    container.append(li);
    summary.push(`${group.name} ${Math.round(percent)}%`);
  });

  svg.setAttribute("aria-label", "Spending by category: " + summary.join(", "));
}

// Bar chart of income and expenses for the last 6 months
function renderTrend() {
  const base = monthSelect.value === "all" ? today().slice(0, 7) : monthSelect.value;
  const [year, number] = base.split("-").map(Number);
  const container = $("trendChart");
  container.innerHTML = "";

  const data = [];
  for (let i = 5; i >= 0; i--) {
    const date = new Date(year, number - 1 - i, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const monthItems = transactions.filter((item) => item.date.startsWith(key));
    data.push({
      key,
      label: date.toLocaleDateString("en-IN", { month: "short" }),
      income: total(monthItems.filter((item) => item.type === "income")),
      expense: total(monthItems.filter((item) => item.type === "expense"))
    });
  }

  const max = Math.max(1, ...data.map((d) => Math.max(d.income, d.expense)));
  const description = [];

  data.forEach((d) => {
    const column = createElement("div", d.key === base ? "trend-col current" : "trend-col");
    const bars = createElement("div", "trend-bars");

    const incomeBar = createElement("div", "t-bar income");
    incomeBar.style.height = (d.income / max) * 100 + "%";
    incomeBar.title = `${d.label} income: ${formatMoney(d.income)}`;

    const expenseBar = createElement("div", "t-bar expense");
    expenseBar.style.height = (d.expense / max) * 100 + "%";
    expenseBar.title = `${d.label} expenses: ${formatMoney(d.expense)}`;

    bars.append(incomeBar, expenseBar);
    column.append(bars, createElement("span", "trend-label", d.label));
    container.append(column);

    description.push(`${d.label}: income ${formatMoney(d.income)}, expenses ${formatMoney(d.expense)}`);
  });

  container.setAttribute("aria-label", "Income and expenses for the last six months. " + description.join("; "));
}

function renderHistory(list) {
  const search = $("searchInput").value.trim().toLowerCase();
  const type = $("typeFilter").value;
  const sort = $("sortSelect").value;

  const results = list.filter((item) =>
    item.description.toLowerCase().includes(search) &&
    (type === "all" || item.type === type)
  );

  const sorters = {
    newest: (a, b) => b.date.localeCompare(a.date),
    oldest: (a, b) => a.date.localeCompare(b.date),
    high: (a, b) => b.amount - a.amount,
    low: (a, b) => a.amount - b.amount
  };
  results.sort(sorters[sort]);

  const container = $("transactionList");
  container.innerHTML = "";

  results.forEach((item) => {
    const li = createElement("li", "transaction");

    const meta = metaFor(item.category);
    const icon = createElement("span", "tx-icon", meta.icon);
    icon.style.background = meta.color + "26"; // same colour, very light
    icon.setAttribute("aria-hidden", "true");

    const details = createElement("div");
    details.append(
      createElement("strong", "", item.description),
      createElement("small", "", `${item.category}, ${formatDate(item.date)}`)
    );

    const sign = item.type === "income" ? "+" : "−";
    const amount = createElement("span", `amount ${item.type}`, sign + formatMoney(item.amount));

    const buttons = createElement("div", "row-buttons");
    const editButton = createElement("button", "btn btn-small btn-ghost", "Edit");
    editButton.type = "button";
    editButton.setAttribute("aria-label", `Edit ${item.description}`);
    editButton.addEventListener("click", () => startEditing(item.id));

    const deleteButton = createElement("button", "btn btn-small btn-danger", "Delete");
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Delete ${item.description}`);
    deleteButton.addEventListener("click", () => deleteTransaction(item.id));

    buttons.append(editButton, deleteButton);
    li.append(icon, details, amount, buttons);
    container.append(li);
  });

  let empty = "";
  if (list.length === 0) empty = "🪙 No transactions for this period. Add one above or load sample data.";
  else if (results.length === 0) empty = "🔍 Nothing matches. Try a different search or type.";
  $("emptyMessage").textContent = empty;
}

// ===== Add, edit and delete =====
function fillCategories(type) {
  categorySelect.innerHTML = "";
  CATEGORIES[type].forEach((name) => categorySelect.add(new Option(name, name)));
}

function resetForm() {
  editingId = null;
  form.reset();
  fillCategories("expense");
  dateInput.value = today();
  $("formTitle").textContent = "Add a transaction";
  $("submitBtn").textContent = "Add transaction";
  $("cancelBtn").hidden = true;
  $("formError").textContent = "";
}

function startEditing(id) {
  const item = transactions.find((t) => t.id === id);
  if (!item) return;

  editingId = id;
  form.querySelector(`input[value="${item.type}"]`).checked = true;
  fillCategories(item.type);
  descriptionInput.value = item.description;
  amountInput.value = item.amount;
  categorySelect.value = item.category;
  dateInput.value = item.date;

  $("formTitle").textContent = "Edit transaction";
  $("submitBtn").textContent = "Save changes";
  $("cancelBtn").hidden = false;
  $("formError").textContent = "";
  $("add").scrollIntoView();
  descriptionInput.focus({ preventScroll: true });
}

function deleteTransaction(id) {
  const item = transactions.find((t) => t.id === id);
  if (!item || !confirm(`Delete "${item.description}"?`)) return;

  transactions = transactions.filter((t) => t.id !== id);
  save("spendsmart-transactions", transactions);
  if (editingId === id) resetForm();
  render();
  showToast("Transaction deleted");
}

form.addEventListener("submit", (event) => {
  event.preventDefault(); // stop the page from reloading

  const description = descriptionInput.value.trim();
  const amount = Math.round(Number(amountInput.value) * 100) / 100;
  const date = dateInput.value;

  // Validation
  let error = "";
  if (!description) error = "Enter a description.";
  else if (!(amount > 0) || amount > 1000000000) error = "Enter an amount between ₹0.01 and ₹100 crore.";
  else if (!date) error = "Choose a date.";

  $("formError").textContent = error;
  if (error) return;

  const data = {
    id: editingId || Date.now().toString(),
    type: selectedType(),
    description,
    amount,
    category: categorySelect.value,
    date
  };

  const wasEditing = editingId !== null;
  if (wasEditing) {
    transactions = transactions.map((t) => (t.id === editingId ? data : t));
  } else {
    transactions.push(data);
  }

  save("spendsmart-transactions", transactions);
  resetForm();

  // Show the month of the saved transaction
  if (monthSelect.value !== "all") {
    monthSelect.add(new Option(formatMonth(date.slice(0, 7)), date.slice(0, 7)));
    monthSelect.value = date.slice(0, 7);
  }
  render();
  showToast(wasEditing ? "Changes saved" : "Transaction added");
});

form.querySelectorAll('input[name="type"]').forEach((radio) => {
  radio.addEventListener("change", () => fillCategories(selectedType()));
});

$("cancelBtn").addEventListener("click", resetForm);

// ===== Budget =====
$("budgetForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const value = Number($("budgetInput").value);

  if (!(value > 0)) {
    $("budgetError").textContent = "Enter a budget greater than 0.";
    return;
  }

  $("budgetError").textContent = "";
  budget = value;
  save("spendsmart-budget", budget);
  renderBudget();
  showToast("Budget saved");
});

// ===== Filters =====
monthSelect.addEventListener("change", render);
$("searchInput").addEventListener("input", render);
$("typeFilter").addEventListener("change", render);
$("sortSelect").addEventListener("change", render);

// ===== Download CSV =====
function csvCell(value) {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = "'" + text; // stop spreadsheet formulas
  return `"${text.replace(/"/g, '""')}"`;
}

$("exportBtn").addEventListener("click", () => {
  if (transactions.length === 0) {
    showToast("Add a transaction before downloading");
    return;
  }

  const rows = [["Date", "Type", "Category", "Description", "Amount"]];
  transactions.forEach((t) => rows.push([t.date, t.type, t.category, t.description, t.amount]));
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");

  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "spendsmart.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  showToast("CSV downloaded");
});

// ===== Sample data (useful for your demo) =====
// Three months of entries, so the charts look good straight away.
// Each row: [months ago, day of month, type, description, amount, category]
$("sampleBtn").addEventListener("click", () => {
  if (transactions.length > 0 && !confirm("Add sample entries to your existing data?")) return;

  const samples = [
    [0, 1, "income", "Monthly pocket money", 10000, "Pocket money"],
    [0, 4, "income", "Logo design work", 2500, "Freelance"],
    [0, 2, "expense", "Canteen lunch", 850, "Food"],
    [0, 3, "expense", "Bus pass", 600, "Travel"],
    [0, 5, "expense", "Course books", 1400, "Education"],
    [0, 6, "expense", "Mobile recharge", 299, "Bills"],
    [0, 8, "expense", "Movie night", 450, "Entertainment"],
    [1, 1, "income", "Monthly pocket money", 10000, "Pocket money"],
    [1, 12, "income", "Birthday gift", 1500, "Gift"],
    [1, 3, "expense", "Canteen lunch", 920, "Food"],
    [1, 7, "expense", "Bus pass", 600, "Travel"],
    [1, 15, "expense", "New headphones", 1799, "Shopping"],
    [1, 20, "expense", "Doctor visit", 500, "Health"],
    [1, 22, "expense", "Mobile recharge", 299, "Bills"],
    [2, 1, "income", "Monthly pocket money", 10000, "Pocket money"],
    [2, 10, "income", "Website project", 3500, "Freelance"],
    [2, 4, "expense", "Canteen lunch", 780, "Food"],
    [2, 9, "expense", "Bus pass", 600, "Travel"],
    [2, 18, "expense", "Exam fees", 1200, "Education"],
    [2, 25, "expense", "Weekend trip", 1500, "Entertainment"]
  ];

  const now = new Date();
  const todayDay = now.getDate();

  samples.forEach(([monthsAgo, day, type, description, amount, category], index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    // never put a sample entry in the future
    const safeDay = Math.min(day, monthsAgo === 0 ? todayDay : lastDay);
    const month = String(date.getMonth() + 1).padStart(2, "0");

    transactions.push({
      id: `${Date.now()}-${index}`,
      type, description, amount, category,
      date: `${date.getFullYear()}-${month}-${String(safeDay).padStart(2, "0")}`
    });
  });

  if (!budget) {
    budget = 5000;
    $("budgetInput").value = budget;
    save("spendsmart-budget", budget);
  }

  save("spendsmart-transactions", transactions);
  monthSelect.value = today().slice(0, 7);
  render();
  showToast("Sample data added");
});

// ===== Delete everything =====
$("clearBtn").addEventListener("click", () => {
  if (!confirm("Delete all transactions and your budget? This cannot be undone.")) return;

  transactions = [];
  budget = 0;
  save("spendsmart-transactions", transactions);
  save("spendsmart-budget", budget);
  $("budgetInput").value = "";
  resetForm();
  render();
  showToast("All data deleted");
});

// ===== Dark mode =====
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("themeBtn").textContent = theme === "dark" ? "Light mode" : "Dark mode";
}

$("themeBtn").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  setTheme(next);
  save("spendsmart-theme", next);
});

// ===== Front page demo button =====
$("heroDemoBtn").addEventListener("click", () => {
  $("sampleBtn").click(); // reuse the "Load sample data" button
  $("overview").scrollIntoView();
});

// ===== Greeting =====
function showGreeting() {
  const hour = new Date().getHours();
  const word = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  $("greeting").textContent = `${word} · ${date}`;
}

// ===== Highlight the menu link of the section you are viewing =====
function watchSections() {
  if (!("IntersectionObserver" in window)) return;

  const links = document.querySelectorAll("nav a");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((link) => {
        const active = link.getAttribute("href") === "#" + entry.target.id;
        if (active) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    });
  }, { rootMargin: "-35% 0px -55% 0px" });

  ["overview", "add", "history", "help"].forEach((id) => observer.observe($(id)));
}

// ===== Start the app =====
// Use the visitor's own computer theme the first time they open the site
const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
setTheme(load("spendsmart-theme", prefersDark ? "dark" : "light"));
if (budget) $("budgetInput").value = budget;
showGreeting();
watchSections();
resetForm();
render();
