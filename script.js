/* =========================================================
   Body Scent — script.js
   ใช้ไฟล์เดียวร่วมกันทุกหน้า แต่ละส่วนจะทำงานก็ต่อเมื่อ
   เจอ element ที่เกี่ยวข้องในหน้านั้นๆ เท่านั้น
   ========================================================= */

const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbysM5j2u396qfgjfkNrPbNps3ylbhqbhPlBh7ONVCgdv6DIO0pFWI8_rV8OMR6JDTXd/exec';
const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRBp7oB-ZWPN5T3XN6B2WwjxcKJ4ee1hCLN0Mk4foA0lXGRayntzj0eE9bwileaASp0tRmiVCos_3rU/pub?gid=0&single=true&output=csv';

const MOOD_LABELS = {
  all: 'ทั้งหมด',
  fresh: 'Fresh',
  sweet: 'Sweet',
  confident: 'Confident',
  romance: 'Romance'
};

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('product-list')) {
    initProductPage();
  }
  if (document.getElementById('orderForm')) {
    initOrderPage();
  }
  if (document.querySelector('#ordersTable tbody')) {
    initAdminPage();
  }
});

/* =========================================================
   1) product.html — แสดงสินค้า + กรองตาม mood
   ========================================================= */
function initProductPage() {
  const listEl = document.getElementById('product-list');
  const filterBar = document.getElementById('filter-bar');

  fetch('products.json')
    .then(res => res.json())
    .then(products => {
      const moodFromUrl = new URLSearchParams(window.location.search).get('mood');
      const initialMood = moodFromUrl && MOOD_LABELS[moodFromUrl] ? moodFromUrl : 'all';

      if (filterBar) {
        renderFilterBar(filterBar, initialMood, (selectedMood) => {
          renderProductList(listEl, products, selectedMood);
        });
      }

      renderProductList(listEl, products, initialMood);
    })
    .catch(error => {
      console.error(error);
      if (listEl) {
        listEl.innerHTML = '<p class="text-soft">ไม่สามารถโหลดข้อมูลสินค้าได้ในขณะนี้</p>';
      }
    });
}

function renderFilterBar(filterBar, activeMood, onChange) {
  filterBar.innerHTML = '';

  Object.keys(MOOD_LABELS).forEach(mood => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--ghost filter-btn';
    btn.textContent = MOOD_LABELS[mood];
    btn.dataset.mood = mood;

    if (mood === activeMood) {
      btn.classList.add('filter-btn--active');
    }

    btn.addEventListener('click', () => {
      filterBar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('filter-btn--active'));
      btn.classList.add('filter-btn--active');
      onChange(mood);
    });

    filterBar.appendChild(btn);
  });
}

function renderProductList(listEl, products, mood) {
  if (!listEl) return;

  const filtered = mood === 'all'
    ? products
    : products.filter(p => p.mood === mood);

  if (filtered.length === 0) {
    listEl.innerHTML = '<p class="text-soft">ไม่พบสินค้าในหมวดนี้</p>';
    return;
  }

  listEl.innerHTML = filtered.map(renderProductCard).join('');
}

function renderProductCard(product) {
  const orderUrl = `order.html?item=${encodeURIComponent(product.name + ' ' + product.size)}&price=${encodeURIComponent(product.price)}`;

  return `
    <div class="card mood-${escapeHtml(product.mood)}">
      <img class="card__image" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}">
      <div class="card__mood">${escapeHtml(MOOD_LABELS[product.mood] || product.mood)}</div>
      <h3 class="card__title">${escapeHtml(product.name)}</h3>
      <div class="card__meta">${escapeHtml(product.size)}</div>
      <div class="card__price">${Number(product.price).toLocaleString('th-TH')} บาท</div>
      <a class="btn btn--primary" href="${orderUrl}">สั่งซื้อ</a>
    </div>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* =========================================================
   2) order.html — เติมฟอร์มจาก URL + ส่งคำสั่งซื้อ
   ========================================================= */
function initOrderPage() {
  const params = new URLSearchParams(window.location.search);
  const itemParam = params.get('item');
  const priceParam = params.get('price');

  const itemsField = document.getElementById('items');
  const totalField = document.getElementById('total');

  if (itemsField && itemParam) {
    itemsField.value = itemParam;
  }

  if (totalField && priceParam) {
    totalField.value = priceParam;
  }

  const form = document.getElementById('orderForm');
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const payload = {
      customerName: document.getElementById('customerName').value,
      contact: document.getElementById('contact').value,
      items: document.getElementById('items').value,
      total: document.getElementById('total').value,
      note: document.getElementById('note').value
    };

    fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
      .then(() => {
        window.location.href = 'thankyou.html';
      })
      .catch(error => {
        console.error(error);
        alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      });
  });
}

/* =========================================================
   3) admin.html — ดึง CSV มาแสดงเป็นตาราง
   ========================================================= */
function initAdminPage() {
  const tbody = document.querySelector('#ordersTable tbody');

  fetch(SHEET_CSV_URL)
    .then(res => res.text())
    .then(csvText => {
      const rows = parseCSV(csvText);

      // แถวแรกเป็น header (ถ้ามี) — ตัดทิ้งถ้าเป็นข้อความ ไม่ใช่วันที่
      const dataRows = rows.length && isHeaderRow(rows[0]) ? rows.slice(1) : rows;

      // เรียงล่าสุดขึ้นก่อน
      const sorted = dataRows.slice().reverse();

      renderOrdersTable(tbody, sorted);
    })
    .catch(error => {
      console.error(error);
      tbody.innerHTML = '<tr><td colspan="6">ไม่สามารถโหลดข้อมูลคำสั่งซื้อได้ในขณะนี้</td></tr>';
    });
}

function isHeaderRow(row) {
  if (!row || !row.length) return false;
  const firstCell = row[0].trim().toLowerCase();
  return firstCell === '' || isNaN(Date.parse(row[0])) && !/^\d/.test(firstCell);
}

function renderOrdersTable(tbody, rows) {
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="6">ยังไม่มีคำสั่งซื้อ</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(row => {
    const [timestamp, customerName, contact, items, total, note] = row;
    return `
      <tr>
        <td>${escapeHtml(timestamp || '')}</td>
        <td>${escapeHtml(customerName || '')}</td>
        <td>${escapeHtml(contact || '')}</td>
        <td>${escapeHtml(items || '')}</td>
        <td>${escapeHtml(total || '')}</td>
        <td>${escapeHtml(note || '')}</td>
      </tr>
    `;
  }).join('');
}

/**
 * Parse CSV text เป็น array ของ array (แต่ละแถว = array ของ cell)
 * รองรับ: คอมม่าในเครื่องหมายคำพูด, เครื่องหมายคำพูดซ้อน (""), ขึ้นบรรทัดใหม่ในเซลล์
 */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let insideQuotes = false;

  // normalize line endings
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const char = normalized[i];
    const nextChar = normalized[i + 1];

    if (insideQuotes) {
      if (char === '"' && nextChar === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        insideQuotes = false;
      } else {
        cell += char;
      }
    } else {
      if (char === '"') {
        insideQuotes = true;
      } else if (char === ',') {
        row.push(cell);
        cell = '';
      } else if (char === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += char;
      }
    }
  }

  // แถวสุดท้ายถ้ายังมีข้อมูลค้างอยู่
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  // ตัดแถวว่างทิ้ง (เช่น บรรทัดว่างท้ายไฟล์)
  return rows.filter(r => r.some(c => c.trim() !== ''));
}
