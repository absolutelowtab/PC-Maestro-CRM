(function () {
    let orders = [];
    let rentPayments = [];

    function loadData() {
        const storedOrders = localStorage.getItem('pcmaestro_orders');
        if (storedOrders) orders = JSON.parse(storedOrders);
        else orders = [];

        const storedRent = localStorage.getItem('pcmaestro_rent');
        if (storedRent) rentPayments = JSON.parse(storedRent);
        else rentPayments = [{ month: '2026-06', rent: 10000, utility: 0 }];
    }

    function saveOrders() { localStorage.setItem('pcmaestro_orders', JSON.stringify(orders)); }
    function saveRent() { localStorage.setItem('pcmaestro_rent', JSON.stringify(rentPayments)); }

    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[m] || m);
    }

    function getTaxRate() {
        const radio = document.querySelector('input[name="taxRate"]:checked');
        return radio ? parseFloat(radio.value) / 100 : 0.04;
    }

    function getGrossIncome() {
        let g = 0;
        orders.forEach(o => { if (o.status !== 'Отменён') g += o.amount; });
        return g;
    }

    function updateAnalytics() {
        const gross = getGrossIncome();
        const taxRate = getTaxRate();
        const tax = gross * taxRate;
        const net = gross - tax;
        const completed = orders.filter(o => o.status === 'Выполнен').length;

        document.getElementById('grossIncome').innerText = Math.round(gross).toLocaleString() + ' ₽';
        document.getElementById('taxAmount').innerText = Math.round(tax).toLocaleString() + ' ₽';
        const netEl = document.getElementById('netIncome');
        netEl.innerText = Math.round(net).toLocaleString() + ' ₽';
        netEl.className = net >= 0 ? 'income-positive' : 'income-negative';
        document.getElementById('totalOrdersCount').innerText = orders.length;
        document.getElementById('completedCount').innerText = completed;

        updateFinalProfit(gross, tax);
    }

    function updateFinalProfit(gross, tax) {
        let totalRent = 0;
        rentPayments.forEach(p => { totalRent += (p.rent || 0) + (p.utility || 0); });
        const final = gross - tax - totalRent;
        document.getElementById('totalRentExpenses').innerText = Math.round(totalRent).toLocaleString() + ' ₽';
        const finalSpan = document.getElementById('finalProfit');
        finalSpan.innerText = Math.round(final).toLocaleString() + ' ₽';
        finalSpan.className = final >= 0 ? 'income-positive' : 'income-negative';
    }

    function renderOrdersTable() {
        const tbody = document.getElementById('ordersList');
        if (!orders.length) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:24px;">Нет заказов — создайте первый</td></tr>';
            updateAnalytics();
            return;
        }
        let html = '';
        orders.forEach(order => {
            let statusBadge = '';
            if (order.status === 'Выполнен') statusBadge = 'badge-done';
            else if (order.status === 'В работе') statusBadge = 'badge-progress';
            else statusBadge = 'badge-cancelled';

            html += `<tr class="order-row">
                <td style="font-family:var(--font-mono); font-size:0.75rem; color:#8e9db0;">#${order.id.toString().slice(-5)}</td>
                <td>${order.date}</td>
                <td>${escapeHtml(order.description)}</td>
                <td style="font-weight:500;">${order.amount.toLocaleString()} ₽</td>
                <td><span class="badge ${statusBadge}">${order.status}</span></td>
                <td><button class="small icon-only" style="font-size:1rem;" title="Редактировать" onclick="window._editOrder(${order.id})">✏️</button></td>
              </tr>`;
        });
        tbody.innerHTML = html;
        updateAnalytics();
    }

    window._editOrder = function (id) {
        const order = orders.find(o => o.id == id);
        if (!order) return;
        document.getElementById('orderDesc').value = order.description;
        document.getElementById('orderAmount').value = order.amount;
        document.getElementById('orderDate').value = order.date;
        document.getElementById('orderStatus').value = order.status;
        document.getElementById('editOrderId').value = order.id;
        document.getElementById('modalTitle').innerText = '✏️ Редактирование заказа';
        document.getElementById('deleteOrderBtn').style.display = 'inline-flex';
        document.getElementById('orderModal').style.display = 'flex';
    };

    window._updateOrderStatus = function (id, newStatus) {
        const order = orders.find(o => o.id == id);
        if (order) {
            order.status = newStatus;
            saveOrders();
            renderOrdersTable();
        }
    };

    function closeModal() {
        document.getElementById('orderModal').style.display = 'none';
        document.getElementById('editOrderId').value = '';
        document.getElementById('deleteOrderBtn').style.display = 'none';
        document.getElementById('orderDesc').value = '';
        document.getElementById('orderAmount').value = '0';
        document.getElementById('orderDate').value = new Date().toISOString().slice(0, 10);
        document.getElementById('orderStatus').value = 'В работе';
        document.getElementById('modalTitle').innerText = 'Новый заказ';
    }

    function saveOrderFromModal() {
        const desc = document.getElementById('orderDesc').value.trim();
        let amount = parseFloat(document.getElementById('orderAmount').value);
        if (isNaN(amount) || amount < 0) amount = 0;
        const date = document.getElementById('orderDate').value;
        const status = document.getElementById('orderStatus').value;
        const editId = document.getElementById('editOrderId').value;
        if (!desc) { alert('Укажите описание услуги'); return; }

        if (editId) {
            const idx = orders.findIndex(o => o.id == editId);
            if (idx !== -1) {
                orders[idx] = { ...orders[idx], description: desc, amount, date, status };
                saveOrders();
                renderOrdersTable();
            }
        } else {
            orders.push({ id: Date.now(), date, description: desc, amount, status });
            saveOrders();
            renderOrdersTable();
        }
        closeModal();
    }

    function deleteOrder() {
        const id = document.getElementById('editOrderId').value;
        if (id && confirm('Удалить заказ безвозвратно?')) {
            orders = orders.filter(o => o.id != id);
            saveOrders();
            renderOrdersTable();
            closeModal();
        }
    }

    function renderRentHistory() {
        const container = document.getElementById('rentHistoryList');
        if (!rentPayments.length) {
            container.innerHTML = '<div style="color:var(--text-muted); padding:12px;">Нет записей. Добавьте месяц и нажмите сохранить.</div>';
            return;
        }
        let html = '';
        [...rentPayments].reverse().forEach(p => {
            const total = (p.rent || 0) + (p.utility || 0);
            html += `<div class="rent-item" style="background:#0d131c; border-radius:14px; padding:10px 14px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
                <div><strong style="color:#e0e6f0;">${p.month}</strong><br><span style="font-size:0.7rem; color:var(--text-muted);">аренда ${(p.rent || 0).toLocaleString()}₽ + эл. ${(p.utility || 0).toLocaleString()}₽</span></div>
                <div style="color:var(--green); font-weight:550;">${total.toLocaleString()}₽ <span style="font-size:0.7rem; color:#6ee7b7;">✔ оплачено</span></div>
              </div>`;
        });
        container.innerHTML = html;
        updateAnalytics();
    }

    function saveCurrentRent() {
        const month = document.getElementById('rentMonth').value;
        let rent = parseFloat(document.getElementById('rentAmount').value) || 0;
        let utility = parseFloat(document.getElementById('utilityAmount').value) || 0;
        const idx = rentPayments.findIndex(p => p.month === month);
        if (idx !== -1) rentPayments[idx] = { month, rent, utility };
        else rentPayments.push({ month, rent, utility });
        saveRent();
        renderRentHistory();
    }

    function exportBackup() {
        const backup = {
            orders: orders,
            rentPayments: rentPayments,
            exportDate: new Date().toISOString()
        };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const dateStr = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `pcmaestro_backup_${dateStr}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function importBackup(file) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function (e) {
            try {
                const data = JSON.parse(e.target.result);
                if (!data.orders || !Array.isArray(data.orders) || !data.rentPayments || !Array.isArray(data.rentPayments)) {
                    throw new Error('Неверная структура файла');
                }
                if (!confirm('Заменить все текущие данные содержимым файла? Это действие нельзя отменить.')) return;
                orders = data.orders;
                rentPayments = data.rentPayments;
                saveOrders();
                saveRent();
                renderOrdersTable();
                renderRentHistory();
                alert('Данные успешно импортированы.');
            } catch (err) {
                alert('Ошибка импорта: ' + err.message);
            }
        };
        reader.readAsText(file);
    }

    function initImportInput() {
        const fileInput = document.getElementById('importFileInput');
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) importBackup(file);
            fileInput.value = '';
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        loadData();
        renderOrdersTable();
        renderRentHistory();

        document.getElementById('openOrderModalBtn').onclick = () => {
            document.getElementById('editOrderId').value = '';
            document.getElementById('deleteOrderBtn').style.display = 'none';
            document.getElementById('orderDesc').value = '';
            document.getElementById('orderAmount').value = '0';
            document.getElementById('orderDate').value = new Date().toISOString().slice(0, 10);
            document.getElementById('orderStatus').value = 'В работе';
            document.getElementById('modalTitle').innerText = 'Новый заказ';
            document.getElementById('orderModal').style.display = 'flex';
        };
        document.getElementById('closeModalBtn').onclick = closeModal;
        document.getElementById('saveOrderBtn').onclick = saveOrderFromModal;
        document.getElementById('deleteOrderBtn').onclick = deleteOrder;
        document.getElementById('saveRentBtn').onclick = saveCurrentRent;
        document.getElementById('refreshRentHistory').onclick = renderRentHistory;

        document.querySelectorAll('input[name="taxRate"]').forEach(r => r.addEventListener('change', updateAnalytics));

        window.onclick = (e) => { if (e.target === document.getElementById('orderModal')) closeModal(); };

        document.getElementById('ordersList').addEventListener('change', function (e) {
            if (e.target.classList.contains('status-select')) {
                const id = parseInt(e.target.getAttribute('data-id'));
                if (id) window._updateOrderStatus(id, e.target.value);
            }
        });

        document.getElementById('exportBackupBtn').addEventListener('click', exportBackup);
        document.getElementById('importBackupBtn').addEventListener('click', () => {
            document.getElementById('importFileInput').click();
        });
        initImportInput();
    });
})();