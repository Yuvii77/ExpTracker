 let expenses = JSON.parse(localStorage.getItem('expenses')) || [];
        let editingId = null;
        let pendingAction = null;
        let monthlyBudget = parseFloat(localStorage.getItem('monthlyBudget')) || 0;
        let categoryChart = null;
        let monthlyChart = null;

        // Initialize app
        // cache frequently used DOM elements
        const expenseForm = document.getElementById('expenseForm');
        const descriptionInput = document.getElementById('description');
        const amountInput = document.getElementById('amount');
        const categoryInput = document.getElementById('category');
        const dateInput = document.getElementById('date');
        const tagsInput = document.getElementById('tags');
        const cancelBtn = document.getElementById('cancelBtn');
        const monthlyBudgetInput = document.getElementById('monthlyBudget');
        const filterCategory = document.getElementById('filterCategory');
        const searchInput = document.getElementById('searchInput');
        const startDateInput = document.getElementById('startDate');
        const endDateInput = document.getElementById('endDate');
        const sortByInput = document.getElementById('sortBy');
        const themeToggleBtn = document.getElementById('themeToggle');
        const setBudgetBtn = document.getElementById('setBudgetBtn');
        const exportBtn = document.getElementById('exportBtn');
        const modal = document.getElementById('modal');
        const toast = document.getElementById('toast');

        // initialize app state when DOM is ready
        document.addEventListener('DOMContentLoaded', init);

        function init() {
            dateInput.valueAsDate = new Date();
            monthlyBudgetInput.value = monthlyBudget;
            loadTheme();
            attachEventListeners();
            renderExpenses();
            updateSummary();
            updateBudgetProgress();
            initCharts();
        }

        function attachEventListeners() {
            expenseForm.addEventListener('submit', handleFormSubmit);
            cancelBtn.addEventListener('click', cancelEdit);
            themeToggleBtn.addEventListener('click', toggleTheme);
            setBudgetBtn.addEventListener('click', setBudget);
            exportBtn.addEventListener('click', exportToCSV);

            // filter inputs with debounce
            const debounce = (fn, delay = 300) => {
                let timer;
                return (...args) => {
                    clearTimeout(timer);
                    timer = setTimeout(() => fn.apply(this, args), delay);
                };
            };

            const refreshList = () => {
                renderExpenses();
            };

            filterCategory.addEventListener('change', refreshList);
            sortByInput.addEventListener('change', refreshList);
            searchInput.addEventListener('input', debounce(refreshList));
            startDateInput.addEventListener('change', refreshList);
            endDateInput.addEventListener('change', refreshList);

            modal.addEventListener('click', function(e) {
                if (e.target === this) closeModal();
            });
        }

        // Theme management
        function toggleTheme() {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            
            const btn = document.querySelector('.theme-toggle');
            btn.textContent = newTheme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
            
            // Update charts with new theme
            setTimeout(() => {
                initCharts();
            }, 100);
        }

        function loadTheme() {
            const savedTheme = localStorage.getItem('theme') || 'light';
            document.documentElement.setAttribute('data-theme', savedTheme);
            const btn = document.querySelector('.theme-toggle');
            btn.textContent = savedTheme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
        }

        // handle form submit with validation
        function handleFormSubmit(e) {
            e.preventDefault();
            const description = descriptionInput.value.trim();
            const amount = parseFloat(amountInput.value);
            const category = categoryInput.value;
            const date = dateInput.value;
            const tags = tagsInput.value.trim();

            if (!description || isNaN(amount) || amount <= 0 || !category || !date) {
                showToast('Please fill in all required fields correctly.', 'error');
                return;
            }

            if (editingId) {
                updateExpense(editingId, { description, amount, category, date, tags });
            } else {
                addExpense({ description, amount, category, date, tags });
            }
        }

        function addExpense(expense) {
            const newExpense = {
                id: Date.now(),
                ...expense,
                createdAt: new Date().toISOString()
            };
            
            expenses.push(newExpense);
            saveExpenses();
            renderExpenses();
            updateSummary();
            updateBudgetProgress();
            initCharts();
            
            expenseForm.reset();
            dateInput.valueAsDate = new Date();
            showToast('Expense added successfully!');
        }

        function updateExpense(id, updatedExpense) {
            const index = expenses.findIndex(exp => exp.id === id);
            if (index !== -1) {
                expenses[index] = { ...expenses[index], ...updatedExpense };
                saveExpenses();
                renderExpenses();
                updateSummary();
                updateBudgetProgress();
                initCharts();
                cancelEdit();
                showToast('Expense updated successfully!');
            }
        }

        function editExpense(id) {
            const expense = expenses.find(exp => exp.id === id);
            if (!expense) return;

            descriptionInput.value = expense.description;
            amountInput.value = expense.amount;
            categoryInput.value = expense.category;
            dateInput.value = expense.date;
            tagsInput.value = expense.tags || '';

            editingId = id;
            cancelBtn.style.display = 'inline-block';
            expenseForm.querySelector('button[type="submit"]').textContent = 'Update Expense';
        }

        function cancelEdit() {
            editingId = null;
            expenseForm.reset();
            dateInput.valueAsDate = new Date();
            cancelBtn.style.display = 'none';
            expenseForm.querySelector('button[type="submit"]').textContent = 'Add Expense';
        }

        function deleteExpense(id) {
            pendingAction = () => {
                expenses = expenses.filter(exp => exp.id !== id);
                saveExpenses();
                renderExpenses();
                updateSummary();
                updateBudgetProgress();
                initCharts();
                showToast('Expense deleted successfully!');
            };
            
            showModal('Delete Expense', 'Are you sure you want to delete this expense?');
        }

        // Rendering
        function renderExpenses() {
            const container = document.getElementById('expenseList');
            const filteredExpenses = getFilteredExpenses();
            
            if (filteredExpenses.length === 0) {
                container.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 40px;">No expenses found</p>';
                return;
            }

            container.innerHTML = filteredExpenses.map(expense => `
                <div class="expense-item">
                    <div class="expense-details">
                        <h3>${expense.description}</h3>
                        <div class="expense-meta">
                            <span class="category-badge category-${expense.category}">${expense.category}</span>
                            ${new Date(expense.date).toLocaleDateString('en-IN')}
                            ${expense.tags ? `<span style="color: var(--primary);">${expense.tags}</span>` : ''}
                        </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 16px;">
                        <div class="expense-amount">₹${expense.amount.toLocaleString('en-IN', {minimumFractionDigits: 2})}</div>
                        <div class="expense-actions">
                            <button class="btn btn-secondary" onclick="editExpense(${expense.id})" style="padding: 8px 12px;">✏️</button>
                            <button class="btn btn-danger" onclick="deleteExpense(${expense.id})" style="padding: 8px 12px;">🗑️</button>
                        </div>
                    </div>
                </div>
            `).join('');
        }

        // Filtering and sorting
        function getFilteredExpenses() {
            let filtered = [...expenses];
            
            const categoryFilter = document.getElementById('filterCategory').value;
            const searchTerm = document.getElementById('searchInput').value.toLowerCase();
            const startDate = document.getElementById('startDate').value;
            const endDate = document.getElementById('endDate').value;
            
            if (categoryFilter) {
                filtered = filtered.filter(exp => exp.category === categoryFilter);
            }
            
            if (searchTerm) {
                filtered = filtered.filter(exp => 
                    exp.description.toLowerCase().includes(searchTerm) ||
                    (exp.tags && exp.tags.toLowerCase().includes(searchTerm))
                );
            }
            
            if (startDate) {
                filtered = filtered.filter(exp => exp.date >= startDate);
            }
            
            if (endDate) {
                filtered = filtered.filter(exp => exp.date <= endDate);
            }
            
            return getSortedExpenses(filtered);
        }

        function getSortedExpenses(expenseList) {
            const sortBy = document.getElementById('sortBy').value;
            
            return expenseList.sort((a, b) => {
                switch (sortBy) {
                    case 'date-asc':
                        return new Date(a.date) - new Date(b.date);
                    case 'date-desc':
                        return new Date(b.date) - new Date(a.date);
                    case 'amount-asc':
                        return a.amount - b.amount;
                    case 'amount-desc':
                        return b.amount - a.amount;
                    default:
                        return new Date(b.date) - new Date(a.date);
                }
            });
        }

        function filterExpenses() {
            renderExpenses();
        }

        function sortExpenses() {
            renderExpenses();
        }

        // Summary and budget
        function updateSummary() {
            const total = expenses.reduce((sum, exp) => sum + exp.amount, 0);
            const currentMonth = new Date().getMonth();
            const currentYear = new Date().getFullYear();
            
            const monthlyTotal = expenses
                .filter(exp => {
                    const expDate = new Date(exp.date);
                    return expDate.getMonth() === currentMonth && expDate.getFullYear() === currentYear;
                })
                .reduce((sum, exp) => sum + exp.amount, 0);
            
            const budgetRemaining = monthlyBudget - monthlyTotal;
            
            document.getElementById('totalExpenses').textContent = `₹${total.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
            document.getElementById('monthlyExpenses').textContent = `₹${monthlyTotal.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
            document.getElementById('budgetRemaining').textContent = `₹${budgetRemaining.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
            document.getElementById('totalTransactions').textContent = expenses.length;
        }

        function setBudget() {
            const budget = parseFloat(document.getElementById('monthlyBudget').value);
            if (budget > 0) {
                monthlyBudget = budget;
                localStorage.setItem('monthlyBudget', monthlyBudget);
                updateSummary();
                updateBudgetProgress();
                showToast('Monthly budget updated!');
            }
        }

        function updateBudgetProgress() {
            const container = document.getElementById('budgetProgress');
            if (monthlyBudget === 0) {
                container.innerHTML = '<p style="color: var(--text-muted);">Set a monthly budget to track progress</p>';
                return;
            }
            
            const currentMonth = new Date().getMonth();
            const currentYear = new Date().getFullYear();
            
            const categoryTotals = expenses
                .filter(exp => {
                    const expDate = new Date(exp.date);
                    return expDate.getMonth() === currentMonth && expDate.getFullYear() === currentYear;
                })
                .reduce((acc, exp) => {
                    acc[exp.category] = (acc[exp.category] || 0) + exp.amount;
                    return acc;
                }, {});
            
            const totalSpent = Object.values(categoryTotals).reduce((sum, amount) => sum + amount, 0);
            const percentage = (totalSpent / monthlyBudget) * 100;
            
            container.innerHTML = `
                <div class="budget-item">
                    <span>Monthly Progress</span>
                    <span>₹${totalSpent.toLocaleString('en-IN', {minimumFractionDigits: 2})} / ₹${monthlyBudget.toLocaleString('en-IN', {minimumFractionDigits: 2})}</span>
                </div>
                <div class="budget-progress">
                    <div class="budget-progress-bar ${percentage > 100 ? 'over-budget' : ''}" style="width: ${Math.min(percentage, 100)}%"></div>
                </div>
                <div style="text-align: center; margin-top: 8px; font-size: 0.875rem; color: var(--text-muted);">
                    ${percentage.toFixed(1)}% used
                </div>
            `;
        }

        // Charts
        function initCharts() {
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            const textColor = isDark ? '#f8fafc' : '#0f172a';
            
            // Destroy existing charts
            if (categoryChart) categoryChart.destroy();
            if (monthlyChart) monthlyChart.destroy();
            
            // Category breakdown chart
            const categoryTotals = expenses.reduce((acc, exp) => {
                acc[exp.category] = (acc[exp.category] || 0) + exp.amount;
                return acc;
            }, {});
            
            const ctx1 = document.getElementById('categoryChart').getContext('2d');
            categoryChart = new Chart(ctx1, {
                type: 'doughnut',
                data: {
                    labels: Object.keys(categoryTotals),
                    datasets: [{
                        data: Object.values(categoryTotals),
                        backgroundColor: ['#fbbf24', '#60a5fa', '#34d399', '#a78bfa'],
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            labels: {
                                color: textColor
                            }
                        }
                    }
                }
            });
            
            // Monthly trend chart
            const monthlyData = getMonthlyData();
            const ctx2 = document.getElementById('monthlyChart').getContext('2d');
            monthlyChart = new Chart(ctx2, {
                type: 'line',
                data: {
                    labels: monthlyData.labels,
                    datasets: [{
                        label: 'Monthly Expenses',
                        data: monthlyData.data,
                        borderColor: '#ea580c',
                        backgroundColor: 'rgba(234, 88, 12, 0.1)',
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            labels: {
                                color: textColor
                            }
                        }
                    },
                    scales: {
                        x: {
                            ticks: {
                                color: textColor
                            },
                            grid: {
                                color: isDark ? '#334155' : '#e2e8f0'
                            }
                        },
                        y: {
                            ticks: {
                                color: textColor,
                                callback: function(value) {
                                    return '₹' + value.toLocaleString('en-IN');
                                }
                            },
                            grid: {
                                color: isDark ? '#334155' : '#e2e8f0'
                            }
                        }
                    }
                }
            });
        }

        function getMonthlyData() {
            const monthlyTotals = {};
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            
            expenses.forEach(exp => {
                const date = new Date(exp.date);
                const monthYear = `${months[date.getMonth()]} ${date.getFullYear()}`;
                monthlyTotals[monthYear] = (monthlyTotals[monthYear] || 0) + exp.amount;
            });
            
            const sortedEntries = Object.entries(monthlyTotals).sort((a, b) => {
                const dateA = new Date(a[0]);
                const dateB = new Date(b[0]);
                return dateA - dateB;
            });
            
            return {
                labels: sortedEntries.map(entry => entry[0]),
                data: sortedEntries.map(entry => entry[1])
            };
        }

        // Export functionality
        function exportToCSV() {
            if (expenses.length === 0) {
                showToast('No expenses to export', 'error');
                return;
            }
            
            const headers = ['Date', 'Description', 'Category', 'Amount (₹)', 'Tags'];
            const csvContent = [
                headers.join(','),
                ...expenses.map(exp => [
                    exp.date,
                    `"${exp.description}"`,
                    exp.category,
                    exp.amount,
                    `"${exp.tags || ''}"`
                ].join(','))
            ].join('\n');
            
            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `expenses_${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            window.URL.revokeObjectURL(url);
            
            showToast('Expenses exported successfully!');
        }

        // Modal and toast
        function showModal(title, message) {
            document.getElementById('modalTitle').textContent = title;
            document.getElementById('modalMessage').textContent = message;
            document.getElementById('modal').classList.add('show');
        }

        function closeModal() {
            document.getElementById('modal').classList.remove('show');
            pendingAction = null;
        }

        function confirmAction() {
            if (pendingAction) {
                pendingAction();
                pendingAction = null;
            }
            closeModal();
        }

        function showToast(message, type = 'success') {
            const toast = document.getElementById('toast');
            toast.textContent = message;
            toast.className = `toast ${type}`;
            toast.classList.add('show');
            
            setTimeout(() => {
                toast.classList.remove('show');
            }, 3000);
        }

        // Data persistence
        function saveExpenses() {
            localStorage.setItem('expenses', JSON.stringify(expenses));
        }

        // Close modal when clicking outside
        document.getElementById('modal').addEventListener('click', function(e) {
            if (e.target === this) {
                closeModal();
            }
        });