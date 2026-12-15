/* ============================================================================
   SMART CANTEEN - Student Portal Controller
   ============================================================================ */
const FALLBACK_FOOD_IMG = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80';

const CartStore = {
    getCart() {
        const raw = localStorage.getItem('sc_cart');
        return raw ? JSON.parse(raw) : [];
    },
    saveCart(cart) {
        localStorage.setItem('sc_cart', JSON.stringify(cart));
        updateCartBadge();
    },
    addItem(foodItem, qty = 1) {
        const cart = this.getCart();
        const existing = cart.find(i => i.id === foodItem.id);
        const currentQty = existing ? existing.quantity : 0;

        if (currentQty + qty > foodItem.availableQty) {
            alert(`Only ${foodItem.availableQty} servings of ${foodItem.name} are available right now.`);
            return;
        }

        if (existing) {
            existing.quantity += qty;
            existing.availableQty = foodItem.availableQty;
        } else {
            cart.push({
                id: foodItem.id,
                name: foodItem.name,
                price: foodItem.price,
                imageUrl: foodItem.imageUrl,
                availableQty: foodItem.availableQty,
                quantity: qty
            });
        }
        this.saveCart(cart);
    },
    updateQuantity(foodId, delta) {
        let cart = this.getCart();
        const item = cart.find(i => i.id === foodId);
        if (!item) return;

        const nextQty = item.quantity + delta;
        if (nextQty <= 0) {
            cart = cart.filter(i => i.id !== foodId);
        } else if (nextQty > item.availableQty) {
            alert(`Maximum available stock is ${item.availableQty}.`);
            return;
        } else {
            item.quantity = nextQty;
        }
        this.saveCart(cart);
    },
    removeItem(foodId) {
        const cart = this.getCart().filter(i => i.id !== foodId);
        this.saveCart(cart);
    },
    clear() {
        localStorage.removeItem('sc_cart');
        updateCartBadge();
    },
    getTotalCount() {
        return this.getCart().reduce((sum, item) => sum + item.quantity, 0);
    },
    getTotalAmount() {
        return this.getCart().reduce((sum, item) => sum + (item.price * item.quantity), 0);
    }
};

function updateCartBadge() {
    const badges = document.querySelectorAll('.cart-badge');
    const count = CartStore.getTotalCount();
    badges.forEach(b => b.textContent = count);
}

function initStudentNavbar() {
    updateCartBadge();
    const user = AuthStore.getUser();
    const userDisplay = document.getElementById('studentNameDisplay');
    if (user && userDisplay) {
        userDisplay.textContent = user.name;
    }
}

// --- 1. Auth Page Logic (index.html) ---
function initAuthPage() {
    if (AuthStore.getToken() && AuthStore.getRole() === 'STUDENT') {
        window.location.href = 'menu.html';
        return;
    }

    const loginForm = document.getElementById('studentLoginForm');
    const registerForm = document.getElementById('studentRegisterForm');

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const payload = {
                    collegeEmail: document.getElementById('loginEmail').value,
                    password: document.getElementById('loginPassword').value
                };
                const res = await apiRequest('/auth/student/login', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                AuthStore.saveSession(res);
                window.location.href = 'menu.html';
            } catch (err) {
                showAlert('authAlert', err.message, 'error');
            }
        });
    }

    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const payload = {
                    fullName: document.getElementById('regName').value,
                    collegeEmail: document.getElementById('regEmail').value,
                    password: document.getElementById('regPassword').value
                };
                const res = await apiRequest('/auth/student/register', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                AuthStore.saveSession(res);
                window.location.href = 'menu.html';
            } catch (err) {
                showAlert('authAlert', err.message, 'error');
            }
        });
    }
}

// --- 2. Menu Page Logic (menu.html) ---
let allMenuItems = [];
let selectedCategoryId = null;

async function initMenuPage() {
    if (!AuthStore.requireStudent()) return;
    initStudentNavbar();

    try {
        const [categories, items] = await Promise.all([
            apiRequest('/categories'),
            apiRequest('/menu')
        ]);
        allMenuItems = items;
        renderCategoryPills(categories);
        renderMenuGrid(allMenuItems);

        const searchInput = document.getElementById('menuSearchInput');
        searchInput.addEventListener('input', () => filterMenu());
    } catch (err) {
        showAlert('menuAlert', err.message, 'error');
    }
}

function renderCategoryPills(categories) {
    const container = document.getElementById('categoryPills');
    container.innerHTML = `<button class="cat-pill active" onclick="selectCategory(null, this)">All Items</button>`;
    categories.forEach(cat => {
        container.innerHTML += `<button class="cat-pill" onclick="selectCategory(${cat.id}, this)">${cat.name}</button>`;
    });
}

function selectCategory(catId, btnEl) {
    selectedCategoryId = catId;
    document.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
    btnEl.classList.add('active');
    filterMenu();
}

function filterMenu() {
    const query = document.getElementById('menuSearchInput').value.trim().toLowerCase();
    const filtered = allMenuItems.filter(item => {
        const matchesCat = selectedCategoryId === null || item.category.id === selectedCategoryId;
        const matchesSearch = !query || item.name.toLowerCase().includes(query) ||
            (item.description && item.description.toLowerCase().includes(query));
        return matchesCat && matchesSearch;
    });
    renderMenuGrid(filtered);
}

function renderMenuGrid(items) {
    const grid = document.getElementById('menuGrid');
    if (!items.length) {
        grid.innerHTML = `<div class="card empty-state" style="grid-column: 1/-1;">
            <h3>No food items match your filter</h3>
            <p>Try clearing the search bar or selecting another category.</p>
        </div>`;
        return;
    }

    grid.innerHTML = items.map(item => {
        const available = item.isAvailable && item.availableQty > 0;
        return `
        <div class="food-card">
            <div class="food-img-wrap">
                <img src="${item.imageUrl}" alt="${item.name}" onerror="this.src='${FALLBACK_FOOD_IMG}'">
                <span class="stock-tag ${available ? 'stock-in' : 'stock-out'}">
                    ${available ? `${item.availableQty} left` : 'Sold Out'}
                </span>
            </div>
            <div class="food-body">
                <span class="food-cat">${item.category.name}</span>
                <h3 class="food-title">${item.name}</h3>
                <p class="food-desc">${item.description || 'Freshly prepared in the campus kitchen.'}</p>
                <div class="food-footer">
                    <span class="food-price">${formatCurrency(item.price)}</span>
                    <button class="btn btn-primary btn-sm" ${!available ? 'disabled' : ''}
                        onclick="handleAddToCart(${item.id})">
                        ${available ? '+ Add to Cart' : 'Unavailable'}
                    </button>
                </div>
            </div>
        </div>`;
    }).join('');
}

function handleAddToCart(foodId) {
    const item = allMenuItems.find(f => f.id === foodId);
    if (!item) return;
    CartStore.addItem(item, 1);
    showAlert('menuAlert', `Added "${item.name}" to your cart.`, 'success');
    setTimeout(() => {
        const el = document.getElementById('menuAlert');
        if (el) el.style.display = 'none';
    }, 2000);
}

// --- 3. Cart Page Logic (cart.html) ---
function initCartPage() {
    if (!AuthStore.requireStudent()) return;
    initStudentNavbar();
    renderCartView();
}

function renderCartView() {
    const cart = CartStore.getCart();
    const listEl = document.getElementById('cartItemsContainer');
    const subtotalEl = document.getElementById('cartSubtotal');
    const totalEl = document.getElementById('cartTotal');
    const checkoutBtn = document.getElementById('proceedCheckoutBtn');

    if (!cart.length) {
        listEl.innerHTML = `<div class="empty-state">
            <h3>Your cart is currently empty</h3>
            <p style="margin: 0.5rem 0 1.25rem;">Browse today's fresh canteen menu to place a pre-order.</p>
            <a href="menu.html" class="btn btn-primary">Explore Menu</a>
        </div>`;
        subtotalEl.textContent = formatCurrency(0);
        totalEl.textContent = formatCurrency(0);
        if (checkoutBtn) checkoutBtn.disabled = true;
        return;
    }

    if (checkoutBtn) checkoutBtn.disabled = false;

    listEl.innerHTML = cart.map(item => `
        <div class="cart-item">
            <div class="cart-item-info">
                <img src="${item.imageUrl}" alt="${item.name}" onerror="this.src='${FALLBACK_FOOD_IMG}'">
                <div>
                    <h4>${item.name}</h4>
                    <span style="color: var(--text-secondary); font-size: 0.88rem;">
                        ${formatCurrency(item.price)} each
                    </span>
                </div>
            </div>
            <div style="display:flex; align-items:center; gap:1rem; flex-wrap:wrap;">
                <div class="qty-control">
                    <button class="qty-btn" onclick="changeCartQty(${item.id}, -1)">−</button>
                    <span style="min-width:24px; text-align:center; font-weight:700;">${item.quantity}</span>
                    <button class="qty-btn" onclick="changeCartQty(${item.id}, 1)">+</button>
                </div>
                <strong style="min-width:80px; text-align:right;">
                    ${formatCurrency(item.price * item.quantity)}
                </strong>
                <button class="btn btn-danger btn-sm" onclick="removeCartItem(${item.id})">Remove</button>
            </div>
        </div>
    `).join('');

    const total = CartStore.getTotalAmount();
    subtotalEl.textContent = formatCurrency(total);
    totalEl.textContent = formatCurrency(total);
}

function changeCartQty(foodId, delta) {
    CartStore.updateQuantity(foodId, delta);
    renderCartView();
}

function removeCartItem(foodId) {
    CartStore.removeItem(foodId);
    renderCartView();
}

// --- 4. Checkout Page Logic (checkout.html) ---
function initCheckoutPage() {
    if (!AuthStore.requireStudent()) return;
    initStudentNavbar();

    const cart = CartStore.getCart();
    if (!cart.length) {
        window.location.href = 'cart.html';
        return;
    }

    const user = AuthStore.getUser();
    document.getElementById('checkoutStudentName').textContent = user.name;
    document.getElementById('checkoutStudentEmail').textContent = user.identifier;

    const summaryList = document.getElementById('checkoutItemsList');
    summaryList.innerHTML = cart.map(i => `
        <div class="summary-row">
            <span>${i.quantity} × ${i.name}</span>
            <strong>${formatCurrency(i.price * i.quantity)}</strong>
        </div>
    `).join('');
    document.getElementById('checkoutGrandTotal').textContent = formatCurrency(CartStore.getTotalAmount());

    document.getElementById('confirmOrderForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('placeOrderBtn');
        btn.disabled = true;
        btn.textContent = 'Placing Pre-Order...';

        try {
            const payload = {
                items: cart.map(i => ({ foodItemId: i.id, quantity: i.quantity })),
                pickupTime: document.getElementById('pickupSlot').value,
                specialInstructions: document.getElementById('specialNotes').value.trim()
            };

            const order = await apiRequest('/student/orders', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            CartStore.clear();
            localStorage.setItem('sc_last_token', order.tokenNumber);
            window.location.href = `order-tracking.html?token=${encodeURIComponent(order.tokenNumber)}`;
        } catch (err) {
            showAlert('checkoutAlert', err.message, 'error');
            btn.disabled = false;
            btn.textContent = 'Confirm & Generate Token';
        }
    });
}

// --- 5. Order Tracking Logic (order-tracking.html) ---
const STATUS_STEPS = [
    { key: 'ORDER_PLACED', label: 'Order Placed', desc: 'Received by canteen' },
    { key: 'PREPARING', label: 'Preparing', desc: 'Kitchen is cooking' },
    { key: 'READY_FOR_COLLECTION', label: 'Ready for Collection', desc: 'Pick up at counter' },
    { key: 'COLLECTED', label: 'Collected', desc: 'Enjoy your meal!' }
];

let trackingInterval = null;

async function initTrackingPage() {
    if (!AuthStore.requireStudent()) return;
    initStudentNavbar();

    const params = new URLSearchParams(window.location.search);
    const tokenParam = params.get('token') || localStorage.getItem('sc_last_token');
    const searchInput = document.getElementById('tokenSearchInput');

    if (tokenParam) {
        searchInput.value = tokenParam;
        await fetchAndRenderOrder(tokenParam);
        trackingInterval = setInterval(() => fetchAndRenderOrder(searchInput.value, true), 10000);
    }

    document.getElementById('trackTokenForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const token = searchInput.value.trim();
        if (!token) return;
        if (trackingInterval) clearInterval(trackingInterval);
        await fetchAndRenderOrder(token);
        trackingInterval = setInterval(() => fetchAndRenderOrder(token, true), 10000);
    });
}

async function fetchAndRenderOrder(token, silent = false) {
    try {
        const order = await apiRequest(`/student/orders/track/${encodeURIComponent(token)}`);
        localStorage.setItem('sc_last_token', order.tokenNumber);
        document.getElementById('trackingAlert').style.display = 'none';
        renderOrderTracker(order);
    } catch (err) {
        if (!silent) {
            showAlert('trackingAlert', err.message, 'error');
            document.getElementById('trackingResult').style.display = 'none';
        }
    }
}

function renderOrderTracker(order) {
    const resultDiv = document.getElementById('trackingResult');
    resultDiv.style.display = 'block';

    document.getElementById('displayTokenNumber').textContent = order.tokenNumber;
    document.getElementById('displayPickupTime').textContent = order.pickupTime || 'Immediate';
    document.getElementById('displayOrderTime').textContent = new Date(order.createdAt).toLocaleString();
    document.getElementById('displayOrderTotal').textContent = formatCurrency(order.totalAmount);

    const activeIndex = STATUS_STEPS.findIndex(s => s.key === order.status);
    const stepperHtml = STATUS_STEPS.map((step, idx) => {
        let stateClass = '';
        if (idx < activeIndex) stateClass = 'completed';
        else if (idx === activeIndex) stateClass = 'active';

        return `
        <div class="step-item ${stateClass}">
            <div class="step-circle">${idx < activeIndex ? '✓' : idx + 1}</div>
            <strong>${step.label}</strong>
            <div style="font-size:0.78rem; color:var(--text-secondary); margin-top:0.25rem;">${step.desc}</div>
        </div>`;
    }).join('');
    document.getElementById('orderStepper').innerHTML = stepperHtml;

    document.getElementById('trackedItemsList').innerHTML = order.items.map(item => `
        <div class="summary-row">
            <span>${item.quantity} × ${item.foodItem.name}</span>
            <strong>${formatCurrency(item.subtotal)}</strong>
        </div>
    `).join('');
}

// --- 6. Order History Logic (order-history.html) ---
async function initHistoryPage() {
    if (!AuthStore.requireStudent()) return;
    initStudentNavbar();

    const container = document.getElementById('historyContainer');
    try {
        const orders = await apiRequest('/student/orders');
        if (!orders.length) {
            container.innerHTML = `<div class="card empty-state">
                <h3>No past pre-orders yet</h3>
                <p style="margin:0.5rem 0 1.2rem;">Your confirmed canteen orders and pickup tokens will appear here.</p>
                <a href="menu.html" class="btn btn-primary">Order Now</a>
            </div>`;
            return;
        }

        container.innerHTML = orders.map(order => `
            <div class="card" style="margin-bottom: 1.25rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1rem;">
                    <div>
                        <span style="color:var(--text-secondary); font-size:0.84rem;">Token Number</span>
                        <h3 style="color:var(--accent-amber); font-size:1.3rem;">${order.tokenNumber}</h3>
                    </div>
                    <div>
                        <span class="badge badge-${order.status}">${order.status.replaceAll('_', ' ')}</span>
                    </div>
                </div>
                <div style="border-top:1px solid var(--border-color); border-bottom:1px solid var(--border-color); padding:0.85rem 0; margin-bottom:0.85rem;">
                    ${order.items.map(i => `
                        <div class="summary-row" style="margin-bottom:0.35rem;">
                            <span>${i.quantity} × ${i.foodItem.name}</span>
                            <span>${formatCurrency(i.subtotal)}</span>
                        </div>
                    `).join('')}
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
                    <span style="color:var(--text-secondary); font-size:0.85rem;">
                        Placed: ${new Date(order.createdAt).toLocaleString()} • Pickup: ${order.pickupTime || 'Standard'}
                    </span>
                    <div style="display:flex; align-items:center; gap:1rem;">
                        <strong>Total: ${formatCurrency(order.totalAmount)}</strong>
                        <a href="order-tracking.html?token=${encodeURIComponent(order.tokenNumber)}" class="btn btn-secondary btn-sm">
                            Track Status
                        </a>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (err) {
        showAlert('historyAlert', err.message, 'error');
    }
}