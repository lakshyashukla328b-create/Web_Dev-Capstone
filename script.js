// ===== Categories =====
const CATEGORIES = {
  expense: ["Food", "Travel", "Shopping", "Bills", "Education", "Health", "Entertainment", "Other"],
  income: ["Pocket money", "Salary", "Freelance", "Gift", "Other"]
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
  renderBudget();
  renderCategories(visible);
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

function renderSummary(list) {
  const income = total(list.filter((item) => item.type === "income"));
  const expense = total(list.filter((item) => item.type === "expense"));
  const balance = Math.round((income - expense) * 100) / 100;

  $("totalIncome").textContent = formatMoney(income);
  $("totalExpense").textContent = formatMoney(expense);
  $("balance").textContent = formatMoney(balance);
  $("balance").classList.toggle("negative", balance < 0);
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

function renderCategories(list) {
  const expenses = list.filter((item) => item.type === "expense");
  const allSpent = total(expenses);
  const container = $("categoryList");
  container.innerHTML = "";

  if (expenses.length === 0) {
    container.append(createElement("li", "muted", "No expenses yet for this period."));
    return;
  }

  CATEGORIES.expense
    .map((name) => ({ name, sum: total(expenses.filter((item) => item.category === name)) }))
    .filter((group) => group.sum > 0)
    .sort((a, b) => b.sum - a.sum)
    .forEach((group) => {
      const percent = (group.sum / allSpent) * 100;

      const li = createElement("li");
      const row = createElement("div", "category-row");
      row.append(
        createElement("span", "", group.name),
        createElement("span", "", `${formatMoney(group.sum)} (${Math.round(percent)}%)`)
      );

      const bar = createElement("div", "bar");
      const fill = createElement("div");
      fill.style.width = percent + "%";
      bar.append(fill);

      li.append(row, bar);
      container.append(li);
    });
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
    li.append(details, amount, buttons);
    container.append(li);
  });

  let empty = "";
  if (list.length === 0) empty = "No transactions for this period. Add one above or load sample data.";
  else if (results.length === 0) empty = "Nothing matches. Try a different search or type.";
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
$("sampleBtn").addEventListener("click", () => {
  if (transactions.length > 0 && !confirm("Add sample entries to your existing data?")) return;

  const month = today().slice(0, 7);
  const day = today().slice(8);
  const samples = [
    ["income", "Monthly pocket money", 10000, "Pocket money"],
    ["income", "Logo design work", 2500, "Freelance"],
    ["expense", "Canteen lunch", 850, "Food"],
    ["expense", "Bus pass", 600, "Travel"],
    ["expense", "Course books", 1400, "Education"],
    ["expense", "Mobile recharge", 299, "Bills"],
    ["expense", "Movie night", 450, "Entertainment"]
  ];

  samples.forEach(([type, description, amount, category], index) => {
    transactions.push({
      id: `${Date.now()}-${index}`,
      type, description, amount, category,
      date: `${month}-${day}`
    });
  });

  if (!budget) {
    budget = 5000;
    $("budgetInput").value = budget;
    save("spendsmart-budget", budget);
  }

  save("spendsmart-transactions", transactions);
  monthSelect.value = month;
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

// ===== Start the app =====
setTheme(load("spendsmart-theme", "light"));
if (budget) $("budgetInput").value = budget;
resetForm();
render();