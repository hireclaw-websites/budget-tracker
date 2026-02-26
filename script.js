// BudgetTracker - Main Application Logic

// State management
let transactions = JSON.parse(localStorage.getItem('budgetTransactions')) || [];
let chartInstance = null;
let currentFilter = 'all';

// DOM Elements
const balanceEl = document.getElementById('balance');
const totalIncomeEl = document.getElementById('total-income');
const totalExpensesEl = document.getElementById('total-expenses');
const transactionsListEl = document.getElementById('transactions-list');
const incomeForm = document.getElementById('income-form');
const expenseForm = document.getElementById('expense-form');

// Category icons mapping
const categoryIcons = {
    housing: '🏠',
    food: '🍔',
    transport: '🚗',
    utilities: '💡',
    entertainment: '🎬',
    shopping: '🛍️',
    health: '⚕️',
    other: '📦',
    income: '💵'
};

// Category colors for chart
const categoryColors = {
    housing: '#3b82f6',
    food: '#f59e0b',
    transport: '#8b5cf6',
    utilities: '#06b6d4',
    entertainment: '#ec4899',
    shopping: '#f97316',
    health: '#ef4444',
    other: '#6b7280'
};

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    updateUI();
    initChart();
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    incomeForm.addEventListener('submit', handleAddIncome);
    expenseForm.addEventListener('submit', handleAddExpense);
    
    // Tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.dataset.filter;
            renderTransactions();
        });
    });
}

// Add income handler
function handleAddIncome(e) {
    e.preventDefault();
    
    const desc = document.getElementById('income-desc').value.trim();
    const amount = parseFloat(document.getElementById('income-amount').value);
    
    if (!desc || isNaN(amount) || amount <= 0) return;
    
    const transaction = {
        id: Date.now(),
        type: 'income',
        description: desc,
        amount: amount,
        category: 'income',
        date: new Date().toISOString()
    };
    
    transactions.push(transaction);
    saveTransactions();
    updateUI();
    incomeForm.reset();
}

// Add expense handler
function handleAddExpense(e) {
    e.preventDefault();
    
    const desc = document.getElementById('expense-desc').value.trim();
    const category = document.getElementById('expense-category').value;
    const amount = parseFloat(document.getElementById('expense-amount').value);
    
    if (!desc || isNaN(amount) || amount <= 0) return;
    
    const transaction = {
        id: Date.now(),
        type: 'expense',
        description: desc,
        amount: amount,
        category: category,
        date: new Date().toISOString()
    };
    
    transactions.push(transaction);
    saveTransactions();
    updateUI();
    expenseForm.reset();
}

// Delete transaction
function deleteTransaction(id) {
    transactions = transactions.filter(t => t.id !== id);
    saveTransactions();
    updateUI();
}

// Save to localStorage
function saveTransactions() {
    localStorage.setItem('budgetTransactions', JSON.stringify(transactions));
}

// Update all UI elements
function updateUI() {
    updateSummary();
    renderTransactions();
    updateChart();
}

// Update summary cards
function updateSummary() {
    const income = transactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);
    
    const expenses = transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);
    
    const balance = income - expenses;
    
    totalIncomeEl.textContent = formatCurrency(income);
    totalExpensesEl.textContent = formatCurrency(expenses);
    balanceEl.textContent = formatCurrency(balance);
    
    // Color code balance
    balanceEl.style.color = balance >= 0 ? '#ffffff' : '#fecaca';
}

// Render transactions list
function renderTransactions() {
    let filtered = transactions;
    
    if (currentFilter === 'income') {
        filtered = transactions.filter(t => t.type === 'income');
    } else if (currentFilter === 'expense') {
        filtered = transactions.filter(t => t.type === 'expense');
    }
    
    // Sort by date (newest first)
    filtered = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    if (filtered.length === 0) {
        transactionsListEl.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <p>No transactions yet</p>
            </div>
        `;
        return;
    }
    
    transactionsListEl.innerHTML = filtered.map(t => `
        <div class="transaction-item ${t.type}">
            <div class="transaction-info">
                <div class="transaction-icon">${categoryIcons[t.category] || '📦'}</div>
                <div class="transaction-details">
                    <h4>${escapeHtml(t.description)}</h4>
                    <span class="category">${t.category}</span>
                </div>
            </div>
            <div style="display: flex; align-items: center; gap: 12px;">
                <span class="transaction-amount">
                    ${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount)}
                </span>
                <button class="delete-btn" onclick="deleteTransaction(${t.id})" title="Delete">
                    🗑️
                </button>
            </div>
        </div>
    `).join('');
}

// Initialize Chart.js
function initChart() {
    const ctx = document.getElementById('expense-chart').getContext('2d');
    
    chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: [],
            datasets: [{
                data: [],
                backgroundColor: [],
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 15,
                        font: {
                            size: 12
                        },
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                            return `${label}: ${formatCurrency(value)} (${percentage}%)`;
                        }
                    }
                }
            },
            cutout: '60%'
        }
    });
}

// Update chart data
function updateChart() {
    if (!chartInstance) return;
    
    // Group expenses by category
    const categoryTotals = {};
    transactions
        .filter(t => t.type === 'expense')
        .forEach(t => {
            categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
        });
    
    const labels = Object.keys(categoryTotals).map(cat => 
        cat.charAt(0).toUpperCase() + cat.slice(1)
    );
    const data = Object.values(categoryTotals);
    const colors = Object.keys(categoryTotals).map(cat => categoryColors[cat] || '#6b7280');
    
    // If no expenses, show empty state
    if (data.length === 0) {
        chartInstance.data.labels = ['No expenses yet'];
        chartInstance.data.datasets[0].data = [1];
        chartInstance.data.datasets[0].backgroundColor = ['#e5e7eb'];
    } else {
        chartInstance.data.labels = labels;
        chartInstance.data.datasets[0].data = data;
        chartInstance.data.datasets[0].backgroundColor = colors;
    }
    
    chartInstance.update();
}

// Format currency
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
