/* ============================================================================
   SMART CANTEEN - Admin Portal Controller (Dashboard, Menu, Kitchen, Stock, Reports)
   ============================================================================ */
const ADMIN_FALLBACK_IMG = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80';

function initAdminSidebar() {
    if (!AuthStore.requireAdmin()) return false;
    const user = AuthStore.getUser();
    const el = document.getElementById('adminNameDisplay');
    if (user && el) el.textContent = user.name;
    return true;
}

// --- 1. Admin Login (admin-login.html) ---
function initAdminLoginPage() {
    if (AuthStore.getToken() && AuthStore.getRole() === 'ADMIN') {
        window.location.href = 'admin-dashboard.html';
        return;
    }

    const form = document.getElementById('adminLoginForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const submitBtn = form.querySelector('button[type="submit"]');
        const originalBtnText = submitBtn ? submitBtn.textContent : 'Access Admin Dashboard';

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Signing in...';
        }

        try {
            const payload = {
                username: document.getElementById('adminUsername').value.trim(),
                password: document.getElementById('adminPassword').value
            };

            const res = await apiRequest('/auth/admin/login', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            if (res.role !== 'ADMIN') {
                throw new Error('Access denied: Admin account required.');
            }

            AuthStore.saveSession(res);
            window.location.href = 'admin-dashboard.html';
        } catch (err) {
            showAlert('adminLoginAlert', err.message || 'Invalid admin username or password.', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalBtnText;
            }
        }
    });
}
// --- 2. Admin Dashboard (admin-dashboard.html) ---
let popularChartInstance = null;

async function initAdminDashboard() {
    if (!initAdminSidebar()) return;

    try {
        const data = await apiRequest('/admin/dashboard');
        document.getElementById('kpiTotalOrders').textContent = data.totalOrdersToday;
        document.getElementById('kpiTotalSales').textContent = formatCurrency(data.totalSalesToday);
        document.getElementById('kpiPendingOrders').textContent = data.pendingOrdersCount;
        document.getElementById('kpiReadyOrders').textContent = data.readyForCollectionCount;
        document.getElementById('kpiWastage').textContent = `${data.totalWastageToday} units`;

        // Low-stock alert banner
        const alertBox = document.getElementById('lowStockBanner');
        if (data.lowStockAlerts && data.lowStockAlerts.length > 0) {
            alertBox.style.display = 'block';
            alertBox.innerHTML = `<strong>⚠ Low Ingredient Stock Warning:</strong> ${data.lowStockAlerts.join(' • ')}`;
        }

        // Popular items table
        const popBody = document.getElementById('popularItemsBody');
        if (!data.popularItems.length) {
            popBody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:var(--text-secondary);">No orders placed today yet.</td></tr>`;
        } else {
            popBody.innerHTML = data.popularItems.map(item => `
                <tr>
                    <td><strong>${item.foodName}</strong></td>
                    <td>${item.totalSold} sold</td>
                    <td>${formatCurrency(item.revenue)}</td>
                </tr>
            `).join('');
        }

        // Chart.js Bar Chart
        const ctx = document.getElementById('popularItemsChart');
        if (ctx && window.Chart) {
            if (popularChartInstance) popularChartInstance.destroy();
            popularChartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: data.popularItems.map(i => i.foodName),
                    datasets: [{
                        label: 'Servings Sold Today',
                        data: data.popularItems.map(i => i.totalSold),
                        backgroundColor: '#F59E0B',
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    plugins: { legend: { labels: { color: '#F8FAFC' } } },
                    scales: {
                        x: { ticks: { color: '#94A3B8' }, grid: { color: '#2A354F' } },
                        y: { beginAtZero: true, ticks: { color: '#94A3B8', stepSize: 1 }, grid: { color: '#2A354F' } }
                    }
                }
            });
        }
    } catch (err) {
        showAlert('dashAlert', err.message, 'error');
    }
}

// --- 3. Menu & Availability Management (menu-management.html) ---
let adminMenuCache = [];

async function initMenuManagement() {
    if (!initAdminSidebar()) return;

    await loadCategoriesDropdown();
    await loadAdminMenuTable();

    const imgInput = document.getElementById('foodImageUrl');
    const imgPreview = document.getElementById('imagePreviewBox');
    imgInput.addEventListener('input', () => {
        const url = imgInput.value.trim();
        imgPreview.src = url || ADMIN_FALLBACK_IMG;
    });

    document.getElementById('foodItemForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const editId = document.getElementById('editFoodId').value;
        const payload = {
            categoryId: Number(document.getElementById('foodCategory').value),
            name: document.getElementById('foodName').value,
            description: document.getElementById('foodDescription').value,
            price: Number(document.getElementById('foodPrice').value),
            imageUrl: document.getElementById('foodImageUrl').value,
            availableQty: Number(document.getElementById('foodQty').value),
            isAvailable: document.getElementById('foodAvailable').checked
        };

        try {
            if (editId) {
                await apiRequest(`/admin/menu/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
                showAlert('menuMgmtAlert', 'Food item updated successfully.', 'success');
            } else {
                await apiRequest('/admin/menu', { method: 'POST', body: JSON.stringify(payload) });
                showAlert('menuMgmtAlert', 'New food item added to menu.', 'success');
            }
            resetFoodForm();
            await loadAdminMenuTable();
        } catch (err) {
            showAlert('menuMgmtAlert', err.message, 'error');
        }
    });
}

async function loadCategoriesDropdown() {
    const categories = await apiRequest('/categories');
    const select = document.getElementById('foodCategory');
    select.innerHTML = categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}

async function loadAdminMenuTable() {
    adminMenuCache = await apiRequest('/menu');
    const tbody = document.getElementById('adminMenuTableBody');

    if (!adminMenuCache.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">No food items found.</td></tr>`;
        return;
    }

    tbody.innerHTML = adminMenuCache.map(item => `
        <tr>
            <td>
                <div style="display:flex; align-items:center; gap:0.75rem;">
                    <img src="${item.imageUrl}" alt="${item.name}" onerror="this.src='${ADMIN_FALLBACK_IMG}'"
                         style="width:48px; height:48px; border-radius:8px; object-fit:cover;">
                    <div>
                        <strong>${item.name}</strong>
                        <div style="font-size:0.78rem; color:var(--text-secondary);">${item.description || ''}</div>
                    </div>
                </div>
            </td>
            <td>${item.category.name}</td>
            <td><strong>${formatCurrency(item.price)}</strong></td>
            <td>${item.availableQty}</td>
            <td>
                <span class="badge ${item.isAvailable && item.availableQty > 0 ? 'badge-READY_FOR_COLLECTION' : 'badge-COLLECTED'}">
                    ${item.isAvailable && item.availableQty > 0 ? 'Available' : 'Unavailable'}
                </span>
            </td>
            <td>
                <button class="btn btn-secondary btn-sm" onclick="editFoodItem(${item.id})">Edit</button>
                <button class="btn btn-danger btn-sm" onclick="deleteFoodItem(${item.id}, '${item.name.replace(/'/g, "\\'")}')">Delete</button>
            </td>
        </tr>
    `).join('');
}

function editFoodItem(id) {
    const item = adminMenuCache.find(f => f.id === id);
    if (!item) return;

    document.getElementById('editFoodId').value = item.id;
    document.getElementById('foodFormTitle').textContent = `Edit Food Item: ${item.name}`;
    document.getElementById('foodCategory').value = item.category.id;
    document.getElementById('foodName').value = item.name;
    document.getElementById('foodDescription').value = item.description || '';
    document.getElementById('foodPrice').value = item.price;
    document.getElementById('foodImageUrl').value = item.imageUrl;
    document.getElementById('imagePreviewBox').src = item.imageUrl;
    document.getElementById('foodQty').value = item.availableQty;
    document.getElementById('foodAvailable').checked = item.isAvailable;
    document.getElementById('saveFoodBtn').textContent = 'Update Food Item';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetFoodForm() {
    document.getElementById('foodItemForm').reset();
    document.getElementById('editFoodId').value = '';
    document.getElementById('foodFormTitle').textContent = 'Add New Food Item';
    document.getElementById('saveFoodBtn').textContent = 'Add Food Item';
    document.getElementById('imagePreviewBox').src = ADMIN_FALLBACK_IMG;
}

async function deleteFoodItem(id, name) {
    if (!confirm(`Are you sure you want to delete "${name}" from the menu?`)) return;
    try {
        await apiRequest(`/admin/menu/${id}`, { method: 'DELETE' });
        showAlert('menuMgmtAlert', `"${name}" deleted.`, 'success');
        await loadAdminMenuTable();
    } catch (err) {
        showAlert('menuMgmtAlert', err.message, 'error');
    }
}

// --- 4. Kitchen Order Queue (kitchen-orders.html) ---
const NEXT_STATUS_MAP = {
    'ORDER_PLACED': { next: 'PREPARING', label: 'Start Preparing →', btnClass: 'btn-primary' },
    'PREPARING': { next: 'READY_FOR_COLLECTION', label: 'Mark Ready for Pickup ✓', btnClass: 'btn-primary' },
    'READY_FOR_COLLECTION': { next: 'COLLECTED', label: 'Mark Collected', btnClass: 'btn-secondary' }
};

async function initKitchenQueue() {
    if (!initAdminSidebar()) return;
    await loadKitchenOrders();
    setInterval(loadKitchenOrders, 10000);
}

async function loadKitchenOrders() {
    const includeCollected = document.getElementById('showCollectedToggle')?.checked || false;
    const grid = document.getElementById('kitchenQueueGrid');

    try {
        const orders = await apiRequest(`/admin/orders?includeCollected=${includeCollected}`);
        if (!orders.length) {
            grid.innerHTML = `<div class="card empty-state" style="grid-column: 1/-1;">
                <h3>No orders in queue</h3>
                <p>Incoming student pre-orders will appear here automatically.</p>
            </div>`;
            return;
        }

        grid.innerHTML = orders.map(order => {
            const action = NEXT_STATUS_MAP[order.status];
            return `
            <div class="order-ticket status-${order.status}">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
                        <strong style="font-size:1.25rem; color:var(--accent-amber);">${order.tokenNumber}</strong>
                        <span class="badge badge-${order.status}">${order.status.replaceAll('_', ' ')}</span>
                    </div>
                    <div style="font-size:0.84rem; color:var(--text-secondary); margin-bottom:0.85rem;">
                        Student: <strong style="color:var(--text-primary);">${order.student.fullName}</strong><br>
                        Pickup: ${order.pickupTime || 'Standard'} • ${new Date(order.createdAt).toLocaleTimeString()}
                    </div>
                    <div style="background:var(--bg-secondary); padding:0.75rem; border-radius:8px; margin-bottom:0.85rem;">
                        ${order.items.map(i => `
                            <div style="display:flex; justify-content:space-between; margin-bottom:0.25rem;">
                                <span><strong>${i.quantity}×</strong> ${i.foodItem.name}</span>
                                <span>${formatCurrency(i.subtotal)}</span>
                            </div>
                        `).join('')}
                        ${order.specialInstructions ? `<div style="margin-top:0.5rem; font-size:0.8rem; color:var(--accent-amber);">Note: ${order.specialInstructions}</div>` : ''}
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; padding-top:0.5rem;">
                    <strong>Total: ${formatCurrency(order.totalAmount)}</strong>
                    ${action ? `<button class="btn ${action.btnClass} btn-sm" onclick="advanceOrderStatus(${order.id}, '${action.next}')">${action.label}</button>` : '<span style="color:var(--text-muted); font-size:0.84rem;">Completed</span>'}
                </div>
            </div>`;
        }).join('');
    } catch (err) {
        showAlert('kitchenAlert', err.message, 'error');
    }
}

async function advanceOrderStatus(orderId, nextStatus) {
    try {
        await apiRequest(`/admin/orders/${orderId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: nextStatus })
        });
        await loadKitchenOrders();
    } catch (err) {
        showAlert('kitchenAlert', err.message, 'error');
    }
}

// --- 5. Ingredient & Preparation Management (ingredient-management.html) ---
async function initIngredientManagement() {
    if (!initAdminSidebar()) return;

    await Promise.all([
        loadIngredientsTable(),
        loadFoodAndIngredientDropdowns(),
        loadUsageHistoryTable()
    ]);

    // Save/Update Ingredient
    document.getElementById('ingredientForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const editId = document.getElementById('editIngId').value;
        const payload = {
            name: document.getElementById('ingName').value,
            unit: document.getElementById('ingUnit').value,
            currentStock: Number(document.getElementById('ingStock').value),
            minThreshold: Number(document.getElementById('ingThreshold').value)
        };
        try {
            if (editId) {
                await apiRequest(`/admin/ingredients/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
                showAlert('ingAlert', 'Ingredient stock updated.', 'success');
            } else {
                await apiRequest('/admin/ingredients', { method: 'POST', body: JSON.stringify(payload) });
                showAlert('ingAlert', 'New ingredient added.', 'success');
            }
            document.getElementById('ingredientForm').reset();
            document.getElementById('editIngId').value = '';
            await Promise.all([loadIngredientsTable(), loadFoodAndIngredientDropdowns()]);
        } catch (err) {
            showAlert('ingAlert', err.message, 'error');
        }
    });

    // Map Recipe Ingredient per Serving
    document.getElementById('recipeMapForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            foodItemId: Number(document.getElementById('recipeFoodSelect').value),
            ingredientId: Number(document.getElementById('recipeIngSelect').value),
            quantityRequired: Number(document.getElementById('recipeQtyReq').value)
        };
        try {
            await apiRequest('/admin/recipes', { method: 'POST', body: JSON.stringify(payload) });
            showAlert('ingAlert', 'Recipe mapping saved! Preparing this food will now auto-deduct stock.', 'success');
            document.getElementById('recipeMapForm').reset();
        } catch (err) {
            showAlert('ingAlert', err.message, 'error');
        }
    });

    // Record Food Preparation (Triggers AUTOMATIC Ingredient Deduction)
    document.getElementById('foodPrepForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            foodItemId: Number(document.getElementById('prepFoodSelect').value),
            preparedQty: Number(document.getElementById('prepBatchQty').value),
            addToMenuStock: document.getElementById('prepSyncMenu').checked
        };
        try {
            await apiRequest('/admin/preparations', { method: 'POST', body: JSON.stringify(payload) });
            showAlert('ingAlert', 'Food preparation recorded & recipe ingredients automatically deducted!', 'success');
            document.getElementById('foodPrepForm').reset();
            await Promise.all([loadIngredientsTable(), loadUsageHistoryTable()]);
        } catch (err) {
            showAlert('ingAlert', err.message, 'error');
        }
    });

    // Manual Usage Entry
    document.getElementById('manualUsageForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            ingredientId: Number(document.getElementById('usageIngSelect').value),
            quantityUsed: Number(document.getElementById('usageQty').value),
            remarks: document.getElementById('usageRemarks').value
        };
        try {
            await apiRequest('/admin/ingredients/usage', { method: 'POST', body: JSON.stringify(payload) });
            showAlert('ingAlert', 'Manual ingredient usage recorded.', 'success');
            document.getElementById('manualUsageForm').reset();
            await Promise.all([loadIngredientsTable(), loadUsageHistoryTable()]);
        } catch (err) {
            showAlert('ingAlert', err.message, 'error');
        }
    });
}

let ingredientsCache = [];

async function loadIngredientsTable() {
    ingredientsCache = await apiRequest('/admin/ingredients');
    const tbody = document.getElementById('ingredientsTableBody');
    tbody.innerHTML = ingredientsCache.map(ing => {
        const isLow = Number(ing.currentStock) <= Number(ing.minThreshold);
        return `
        <tr class="${isLow ? 'low-stock-row' : ''}">
            <td><strong>${ing.name}</strong></td>
            <td>${Number(ing.currentStock).toFixed(3)} ${ing.unit}</td>
            <td>${Number(ing.minThreshold).toFixed(3)} ${ing.unit}</td>
            <td>
                <span class="badge ${isLow ? 'badge-PREPARING' : 'badge-READY_FOR_COLLECTION'}">
                    ${isLow ? 'LOW STOCK' : 'Healthy'}
                </span>
            </td>
            <td>
                <button class="btn btn-secondary btn-sm" onclick="populateIngredientEdit(${ing.id})">Restock / Edit</button>
            </td>
        </tr>`;
    }).join('');
}

function populateIngredientEdit(id) {
    const ing = ingredientsCache.find(i => i.id === id);
    if (!ing) return;
    document.getElementById('editIngId').value = ing.id;
    document.getElementById('ingName').value = ing.name;
    document.getElementById('ingUnit').value = ing.unit;
    document.getElementById('ingStock').value = ing.currentStock;
    document.getElementById('ingThreshold').value = ing.minThreshold;
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function loadFoodAndIngredientDropdowns() {
    const [foods, ingredients] = await Promise.all([
        apiRequest('/menu'),
        apiRequest('/admin/ingredients')
    ]);
    const foodOpts = foods.map(f => `<option value="${f.id}">${f.name}</option>`).join('');
    const ingOpts = ingredients.map(i => `<option value="${i.id}">${i.name} (${i.unit})</option>`).join('');

    document.getElementById('recipeFoodSelect').innerHTML = foodOpts;
    document.getElementById('prepFoodSelect').innerHTML = foodOpts;
    document.getElementById('recipeIngSelect').innerHTML = ingOpts;
    document.getElementById('usageIngSelect').innerHTML = ingOpts;
}

async function loadUsageHistoryTable() {
    const logs = await apiRequest('/admin/ingredients/usage');
    const tbody = document.getElementById('usageHistoryBody');
    tbody.innerHTML = logs.slice(0, 15).map(log => `
        <tr>
            <td>${log.usageDate}</td>
            <td><strong>${log.ingredient.name}</strong></td>
            <td>-${Number(log.quantityUsed).toFixed(3)} ${log.ingredient.unit}</td>
            <td><span class="badge ${log.sourceType === 'AUTO_PREPARATION' ? 'badge-ORDER_PLACED' : 'badge-COLLECTED'}">${log.sourceType}</span></td>
            <td>${log.remarks || '-'}</td>
        </tr>
    `).join('');
}

// --- 6. Leftover & Food Waste Management (waste-management.html) ---
async function initWasteManagement() {
    if (!initAdminSidebar()) return;

    const todayStr = new Date().toISOString().split('T')[0];
    document.getElementById('wasteDateInput').value = todayStr;

    const foods = await apiRequest('/menu');
    document.getElementById('wasteFoodSelect').innerHTML = foods.map(f => `<option value="${f.id}">${f.name}</option>`).join('');

    const prepInput = document.getElementById('wastePreparedQty');
    const soldInput = document.getElementById('wasteSoldQty');
    const previewEl = document.getElementById('calculatedLeftoverPreview');

    const updatePreview = () => {
        const prep = Number(prepInput.value || 0);
        const sold = Number(soldInput.value || 0);
        const leftover = prep - sold;
        previewEl.textContent = leftover >= 0 ? `${leftover} units` : 'Invalid (Sold > Prepared)';
        previewEl.style.color = leftover >= 0 ? 'var(--accent-amber)' : 'var(--accent-rose)';
    };

    prepInput.addEventListener('input', updatePreview);
    soldInput.addEventListener('input', updatePreview);

    document.getElementById('wasteRecordForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            foodItemId: Number(document.getElementById('wasteFoodSelect').value),
            preparedQty: Number(prepInput.value),
            soldQty: Number(soldInput.value),
            recordDate: document.getElementById('wasteDateInput').value,
            notes: document.getElementById('wasteNotes').value
        };
        try {
            await apiRequest('/admin/waste', { method: 'POST', body: JSON.stringify(payload) });
            showAlert('wasteAlert', 'Leftover & waste record saved.', 'success');
            document.getElementById('wasteNotes').value = '';
            await loadWasteRecords(payload.recordDate);
        } catch (err) {
            showAlert('wasteAlert', err.message, 'error');
        }
    });

    await loadWasteRecords(todayStr);
}

async function loadWasteRecords(dateStr) {
    const records = await apiRequest(`/admin/waste?date=${dateStr}`);
    const tbody = document.getElementById('wasteTableBody');

    if (!records.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-secondary);">No waste records logged for ${dateStr}.</td></tr>`;
        return;
    }

    tbody.innerHTML = records.map(r => {
        const wastePct = r.preparedQty > 0 ? ((r.leftoverQty / r.preparedQty) * 100).toFixed(1) : '0.0';
        return `
        <tr>
            <td><strong>${r.foodItem.name}</strong></td>
            <td>${r.preparedQty}</td>
            <td>${r.soldQty}</td>
            <td><strong style="color:var(--accent-rose);">${r.leftoverQty}</strong></td>
            <td>${wastePct}%</td>
            <td>${r.notes || '-'}</td>
        </tr>`;
    }).join('');
}

// --- 7. Daily Sales & Waste Reports + Excel Export (daily-reports.html) ---
let currentReportData = null;
let reportChartInstance = null;

async function initDailyReports() {
    if (!initAdminSidebar()) return;

    const dateInput = document.getElementById('reportDateFilter');
    dateInput.value = new Date().toISOString().split('T')[0];

    await fetchDailyReport(dateInput.value);

    dateInput.addEventListener('change', () => fetchDailyReport(dateInput.value));
}

async function fetchDailyReport(dateStr) {
    try {
        const report = await apiRequest(`/admin/reports/daily?date=${dateStr}`);
        currentReportData = report;

        document.getElementById('repTotalOrders').textContent = report.totalOrders;
        document.getElementById('repTotalSales').textContent = formatCurrency(report.totalSales);
        document.getElementById('repTotalPrepared').textContent = report.totalPrepared;
        document.getElementById('repTotalSold').textContent = report.totalSold;
        document.getElementById('repTotalLeftover').textContent = report.totalLeftover;

        const tbody = document.getElementById('reportBreakdownBody');
        if (!report.itemBreakdown.length) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-secondary);">No activity recorded for ${dateStr}.</td></tr>`;
        } else {
            tbody.innerHTML = report.itemBreakdown.map(row => `
                <tr>
                    <td><strong>${row.foodName}</strong></td>
                    <td>${row.categoryName}</td>
                    <td>${row.preparedQty}</td>
                    <td>${row.soldQty}</td>
                    <td style="color:var(--accent-rose); font-weight:700;">${row.leftoverQty}</td>
                    <td><strong>${formatCurrency(row.salesRevenue)}</strong></td>
                </tr>
            `).join('');
        }

        renderReportChart(report.itemBreakdown);
    } catch (err) {
        showAlert('reportAlert', err.message, 'error');
    }
}

function renderReportChart(rows) {
    const ctx = document.getElementById('salesVsWasteChart');
    if (!ctx || !window.Chart) return;
    if (reportChartInstance) reportChartInstance.destroy();

    reportChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: rows.map(r => r.foodName),
            datasets: [
                { label: 'Prepared Qty', data: rows.map(r => r.preparedQty), backgroundColor: '#3B82F6', borderRadius: 4 },
                { label: 'Sold Qty', data: rows.map(r => r.soldQty), backgroundColor: '#10B981', borderRadius: 4 },
                { label: 'Leftover / Waste', data: rows.map(r => r.leftoverQty), backgroundColor: '#F43F5E', borderRadius: 4 }
            ]
        },
        options: {
            responsive: true,
            plugins: { legend: { labels: { color: '#F8FAFC' } } },
            scales: {
                x: { ticks: { color: '#94A3B8' }, grid: { color: '#2A354F' } },
                y: { beginAtZero: true, ticks: { color: '#94A3B8' }, grid: { color: '#2A354F' } }
            }
        }
    });
}

function exportReportToExcel() {
    if (!currentReportData || !currentReportData.itemBreakdown.length) {
        alert('No report rows available to export for this date.');
        return;
    }

    const sheetRows = currentReportData.itemBreakdown.map(r => ({
        'Date': currentReportData.date,
        'Food Item': r.foodName,
        'Category': r.categoryName,
        'Prepared Quantity': r.preparedQty,
        'Sold Quantity': r.soldQty,
        'Leftover / Waste Quantity': r.leftoverQty,
        'Sales Revenue (INR)': Number(r.salesRevenue)
    }));

    const worksheet = XLSX.utils.json_to_sheet(sheetRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Daily Canteen Report');
    XLSX.writeFile(workbook, `SmartCanteen_Report_${currentReportData.date}.xlsx`);
}
