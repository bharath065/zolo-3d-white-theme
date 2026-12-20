import { store } from '../core/store.js';
import { formatMoney } from '../data/i18n.js';
import { downloadCSV, downloadJSONBackup } from '../utils/export.js';
import { showToast } from '../ui/effects.js';

export function renderAdminPortal(container, activeTab = 'overview', { onTabChange, onCatalogMutated }) {
  let period = 'YTD';
  let bkFilter = 'All';
  let userSearch = '';
  let pkgSearch = '';
  let enqFilter = 'All';
  const money = (usd) => formatMoney(usd, store.get().currency);

  const paint = () => {
    const s = store.get();
    const tabs = [
      ['overview', 'Dashboard'],
      ['bookings', 'Bookings & Recovery'],
      ['users', 'Users'],
      ['packages', 'Packages CMS'],
      ['enquiries', 'Enquiries'],
      ['revenue', 'Revenue Analytics'],
      ['content', 'Content & Offers'],
      ['settings', 'System & Backup'],
    ];

    const totalRev = s.bookings.reduce((a, b) => a + Number(b.totalAmount || 0), 0);
    const recoveryCount = s.bookings.filter((b) => b.status === 'Recovery Required').length;
    let bodyHTML = '';

    if (activeTab === 'overview') {
      bodyHTML = `
        <div class="filter-toolbar" style="justify-content:space-between;align-items:center;">
          <span class="section-index">REPORTING WINDOW</span>
          <div class="filter-row">${['30D', '90D', 'YTD'].map((p) => `<button type="button" class="filter-pill ${period === p ? 'active' : ''}" data-period="${p}">${p}</button>`).join('')}</div>
        </div>
        <div class="stats-row-4">
          <div class="stat-card"><strong>${s.bookings.length}</strong><small>Total Bookings (${period})</small></div>
          <div class="stat-card"><strong>${s.users.length}</strong><small>Registered Users</small></div>
          <div class="stat-card"><strong>${money(totalRev)}</strong><small>Gross Demo Volume</small></div>
          <div class="stat-card"><strong>${s.packages.length}</strong><small>Live Catalogue Pkgs</small></div>
        </div>
        <div class="stats-row-4" style="margin-top:14px;">
          <div class="stat-card"><strong>${s.enquiries.length}</strong><small>Open Enquiries</small></div>
          <div class="stat-card"><strong>${recoveryCount}</strong><small>Recovery Queue</small></div>
          <div class="stat-card"><strong>${s.offers.filter((o) => o.active).length}</strong><small>Active Coupons</small></div>
          <div class="stat-card"><strong>18.4%</strong><small>Sample Conversion</small></div>
        </div>
      `;
    } else if (activeTab === 'bookings') {
      const list = bkFilter === 'All' ? s.bookings : s.bookings.filter((b) => b.status === bkFilter);
      bodyHTML = `
        <div class="filter-toolbar">
          <select class="toolbar-select" id="adm-bk-filter">
            ${['All', 'Confirmed (Demo)', 'Pending', 'Completed', 'Recovery Required', 'Cancellation Requested'].map((st) => `<option ${bkFilter === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
          <button type="button" class="primary-pill-btn" style="height:40px;" id="adm-bk-csv">Export Bookings CSV ↓</button>
        </div>
        <div class="data-table-wrap">
          <table class="zolo-table">
            <thead><tr><th>Ref</th><th>Traveler</th><th>Service</th><th>Total</th><th>Status</th><th>Update</th></tr></thead>
            <tbody>
              ${list.map((b) => `
                <tr>
                  <td><code>${b.ref}</code></td><td>${b.travelerName}</td><td>${b.title}</td><td>${money(b.totalAmount)}</td>
                  <td><span class="status-pill">${b.status}</span></td>
                  <td>
                    <select class="toolbar-select" style="height:32px;font-size:11px;" data-adm-bstat="${b.ref}">
                      ${['Confirmed (Demo)', 'Pending', 'Completed', 'Recovery Required', 'Cancellation Requested'].map((st) => `<option ${b.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                    </select>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (activeTab === 'users') {
      const list = s.users.filter((u) => !userSearch || `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(userSearch.toLowerCase()));
      bodyHTML = `
        <form id="adm-user-add" class="filter-toolbar">
          <input name="name" class="toolbar-search" required placeholder="Full Name" />
          <input name="email" type="email" class="toolbar-search" required placeholder="Email" />
          <select name="role" class="toolbar-select"><option>Customer</option><option>B2B Agent</option><option>Admin</option></select>
          <button type="submit" class="primary-pill-btn" style="height:40px;">Add User</button>
        </form>
        <div class="filter-toolbar"><input id="adm-user-q" class="toolbar-search" placeholder="Search users…" value="${userSearch}" /></div>
        <div class="data-table-wrap">
          <table class="zolo-table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.map((u) => `
                <tr>
                  <td><strong>${u.name}</strong></td><td>${u.email}</td><td>${u.role}</td>
                  <td><span class="status-pill">${u.status}</span></td>
                  <td><button type="button" class="link-btn" data-u-tog="${u.id}">${u.status === 'Active' ? 'Suspend' : 'Reactivate'}</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (activeTab === 'packages') {
      const list = s.packages.filter((p) => !pkgSearch || `${p.title} ${p.destination} ${p.category}`.toLowerCase().includes(pkgSearch.toLowerCase()));
      bodyHTML = `
        <form id="adm-pkg-add" class="planner-card booking-form" style="margin-bottom:20px;">
          <h4 style="margin:0;">Add New Holiday Package (Updates Public Explorer Live)</h4>
          <div class="form-row-3">
            <input name="title" class="toolbar-search" required placeholder="Package Title" />
            <input name="destination" class="toolbar-search" required placeholder="Destination" />
            <input name="country" class="toolbar-search" required placeholder="Country" />
            <select name="scope" class="toolbar-select"><option>International</option><option>Domestic</option></select>
            <select name="category" class="toolbar-select"><option>Honeymoon</option><option>Family</option><option>Luxury</option><option>Adventure</option><option>Weekend</option><option>Domestic</option><option>International</option></select>
            <input name="price" type="number" class="toolbar-search" required placeholder="USD Price (e.g. 1290)" />
          </div>
          <button type="submit" class="primary-pill-btn">Create Package</button>
        </form>
        <div class="filter-toolbar"><input id="adm-pkg-q" class="toolbar-search" placeholder="Search catalogue packages…" value="${pkgSearch}" /></div>
        <div class="data-table-wrap">
          <table class="zolo-table">
            <thead><tr><th>Title</th><th>Destination</th><th>Category</th><th>Price</th><th>Action</th></tr></thead>
            <tbody>
              ${list.map((p) => `
                <tr>
                  <td><strong>${p.title}</strong></td><td>${p.destination}, ${p.country}</td><td>${p.category}</td><td>${money(p.price)}</td>
                  <td><button type="button" class="link-btn link-btn--muted" data-pkg-del="${p.id}">Delete</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (activeTab === 'enquiries') {
      const list = enqFilter === 'All' ? s.enquiries : s.enquiries.filter((e) => e.status === enqFilter);
      bodyHTML = `
        <div class="filter-toolbar">
          <select id="adm-enq-f" class="toolbar-select">${['All', 'New', 'In Progress', 'Quoted', 'Closed'].map((x) => `<option ${enqFilter === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
        </div>
        <div class="ts-list">
          ${list.map((e) => `
            <article class="info-panel">
              <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
                <div><span class="section-index">${e.id} · ${e.destination}</span><h4 style="margin:4px 0;">${e.name}</h4><p>${e.email} · ${e.date} · ${e.passengers} pax · Budget ${e.budget}</p></div>
                <select class="toolbar-select" data-enq-st="${e.id}">${['New', 'In Progress', 'Quoted', 'Closed'].map((x) => `<option ${e.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
              </div>
              <ul style="margin:10px 0;">${(e.notes || []).map((n) => `<li>• ${n}</li>`).join('')}</ul>
              <form data-enq-note="${e.id}" style="display:flex;gap:8px;">
                <input name="note" class="toolbar-search" required placeholder="Add internal note…" />
                <button type="submit" class="ghost-pill-btn" style="height:40px;">Add Note</button>
              </form>
            </article>
          `).join('')}
        </div>
      `;
    } else if (activeTab === 'revenue') {
      const months = [
        ['Jul', 42], ['Aug', 58], ['Sep', 66], ['Oct', 74], ['Nov', 88], ['Dec', 96],
      ];
      bodyHTML = `
        <div class="info-panel" style="margin-bottom:18px;">
          <h4>Monthly Demo Revenue Trend (Illustrative Index)</h4>
          <svg viewBox="0 0 600 180" class="revenue-chart" role="img" aria-label="Sample monthly revenue chart">
            ${months.map(([m, val], i) => {
              const x = 45 + i * 90;
              const h = val * 1.25;
              const y = 148 - h;
              return `<rect x="${x}" y="${y}" width="44" height="${h}" rx="10" fill="rgba(13,143,131,0.82)" />
                      <text x="${x + 22}" y="168" fill="#687386" font-size="11" font-weight="600" text-anchor="middle">${m}</text>
                      <text x="${x + 22}" y="${y - 6}" fill="#171b24" font-size="11" font-weight="600" text-anchor="middle">${val}k</text>`;
            }).join('')}
          </svg>
        </div>
        <div class="stats-row-4">
          <div class="stat-card"><strong>${money(totalRev)}</strong><small>YTD Demo Revenue</small></div>
          <div class="stat-card"><strong>${s.bookings.length}</strong><small>Bookings</small></div>
          <div class="stat-card"><strong>${money(s.bookings.length ? Math.round(totalRev / s.bookings.length) : 0)}</strong><small>Avg Order Value</small></div>
          <div class="stat-card"><strong>18.4%</strong><small>Demo Conversion</small></div>
        </div>
      `;
    } else if (activeTab === 'content') {
      bodyHTML = `
        <form id="adm-offer-add" class="planner-card booking-form" style="margin-bottom:20px;">
          <h4 style="margin:0;">Create Promo Offer / Coupon</h4>
          <div class="form-row-3">
            <input name="title" class="toolbar-search" required placeholder="Offer Title" />
            <input name="code" class="toolbar-search" required placeholder="CODE (e.g. WINTER12)" />
            <input name="value" type="number" class="toolbar-search" required placeholder="Discount Value" />
          </div>
          <button type="submit" class="primary-pill-btn">Publish Coupon (Demo)</button>
        </form>
        <div class="data-table-wrap" style="margin-bottom:20px;">
          <table class="zolo-table">
            <thead><tr><th>Code</th><th>Title</th><th>Category</th><th>Active</th><th>Toggle</th></tr></thead>
            <tbody>
              ${s.offers.map((o) => `<tr><td><code>${o.code}</code></td><td>${o.title}</td><td>${o.category}</td><td>${o.active ? 'Yes' : 'No'}</td><td><button type="button" class="link-btn" data-of-tog="${o.id}">${o.active ? 'Deactivate' : 'Activate'}</button></td></tr>`).join('')}
            </tbody>
          </table>
        </div>
        <form id="adm-blog-add" class="planner-card booking-form">
          <h4 style="margin:0;">Publish Travel Journal Article (Updates Blog Live)</h4>
          <div class="form-row-2">
            <input name="title" class="toolbar-search" required placeholder="Article Title" />
            <input name="category" class="toolbar-search" required placeholder="Category" />
          </div>
          <textarea name="body" rows="3" class="toolbar-search" style="height:auto;border-radius:16px;padding:12px;" required placeholder="Article body text…"></textarea>
          <button type="submit" class="primary-pill-btn">Publish Article</button>
        </form>
      `;
    } else if (activeTab === 'settings') {
      const cfg = s.adminSettings;
      bodyHTML = `
        <form id="adm-set-form" class="planner-card booking-form" style="margin-bottom:20px;">
          <div class="form-row-2">
            <label class="field"><span>Site Name</span><input name="siteName" value="${cfg.siteName}" /></label>
            <label class="field"><span>Timezone</span><input name="timezone" value="${cfg.timezone}" /></label>
            <label class="field"><span>SMTP Host (Server Required)</span><input name="smtpHost" value="${cfg.smtpHost}" placeholder="smtp.your-domain.com" /></label>
            <label class="field"><span>Auto Logout (Minutes)</span><input name="autoLogoutMins" type="number" value="${cfg.autoLogoutMins}" /></label>
          </div>
          <button type="submit" class="primary-pill-btn">Save Configuration Locally</button>
        </form>
        <div class="info-panel">
          <h4>Local JSON Backup &amp; Restore</h4>
          <p style="margin-bottom:14px;">Export the entire frontend store (packages, bookings, offers, blogs, markups) as JSON, or validate &amp; restore a saved snapshot.</p>
          <div class="dest-cta-row">
            <button type="button" class="primary-pill-btn" id="adm-export-json">Export JSON Backup ↓</button>
            <label class="ghost-pill-btn" style="display:inline-flex;align-items:center;cursor:pointer;">
              Restore JSON File <input type="file" id="adm-import-json" accept="application/json" hidden />
            </label>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="demo-banner"><span>ADMIN DEMO CONSOLE</span><p>Frontend CRUD operations update the shared live store immediately. Server-level auth, SMTP, and cloud backups require backend infrastructure.</p></div>
      <div class="portal-shell">
        <aside class="portal-sidebar">
          <div class="portal-user-chip"><strong>Zolo Admin</strong><small>Operations Console</small></div>
          ${tabs.map(([id, label]) => `<button type="button" class="sidebar-btn ${activeTab === id ? 'active' : ''}" data-atab="${id}">${label}</button>`).join('')}
        </aside>
        <div class="portal-main">${bodyHTML}</div>
      </div>
    `;

    container.querySelectorAll('[data-atab]').forEach((b) => b.addEventListener('click', () => onTabChange?.(b.dataset.atab)));
    container.querySelectorAll('[data-period]').forEach((b) => b.addEventListener('click', () => { period = b.dataset.period; paint(); }));
    container.querySelector('#adm-bk-filter')?.addEventListener('change', (e) => { bkFilter = e.target.value; paint(); });
    container.querySelector('#adm-bk-csv')?.addEventListener('click', () => {
      downloadCSV('zolo-admin-bookings.csv', ['Ref', 'Traveler', 'Service', 'TotalUSD', 'Status'], store.get().bookings.map((b) => [b.ref, b.travelerName, b.title, b.totalAmount, b.status]));
      showToast('Admin bookings CSV exported');
    });
    container.querySelectorAll('[data-adm-bstat]').forEach((sel) => sel.addEventListener('change', () => {
      store.updateBookingStatus(sel.dataset.admBstat, sel.value);
      showToast(`Updated ${sel.dataset.admBstat}`);
      paint();
    }));
    container.querySelector('#adm-user-q')?.addEventListener('input', (e) => { userSearch = e.target.value; paint(); });
    container.querySelector('#adm-user-add')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      store.update((d) => d.users.push({ id: `u-${Date.now()}`, name: fd.get('name'), email: fd.get('email'), role: fd.get('role'), status: 'Active', bookings: 0 }));
      showToast('User added locally');
      paint();
    });
    container.querySelectorAll('[data-u-tog]').forEach((b) => b.addEventListener('click', () => {
      store.update((d) => { const u = d.users.find((x) => x.id === b.dataset.uTog); if (u) u.status = u.status === 'Active' ? 'Suspended' : 'Active'; });
      paint();
    }));
    container.querySelector('#adm-pkg-q')?.addEventListener('input', (e) => { pkgSearch = e.target.value; paint(); });
    container.querySelector('#adm-pkg-add')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const price = Number(fd.get('price')) || 999;
      store.update((d) => d.packages.unshift({
        id: `pkg-custom-${Date.now()}`,
        title: fd.get('title'),
        destinationId: String(fd.get('destination')).toLowerCase(),
        destination: fd.get('destination'),
        country: fd.get('country'),
        scope: fd.get('scope'),
        category: fd.get('category'),
        tags: [fd.get('category'), fd.get('scope')],
        days: 5, nights: 4, price, priceLabel: `$${price.toLocaleString()}`,
        hotelTier: '4/5-Star Curated', tripType: 'Private', bestMonths: 'Year-Round', popularity: 99, rating: '4.9', badge: 'Admin Added',
        image: './images/cards/paris.webp', heroImage: './images/hero/paris.webp',
        highlights: ['Admin-created sample package'], inclusions: ['Hotel stay', 'Breakfast', 'Transfers'], exclusions: ['Flights'], addons: ['Custom tours'],
        itinerary: [{ day: '01', title: 'Arrival', desc: 'Airport pickup & check-in.' }, { day: '02', title: 'Exploration', desc: 'Guided city highlights.' }],
      }));
      onCatalogMutated?.();
      showToast('Package published to public catalogue');
      paint();
    });
    container.querySelectorAll('[data-pkg-del]').forEach((b) => b.addEventListener('click', () => {
      if (!confirm('Delete this package from the local catalogue?')) return;
      store.update((d) => { d.packages = d.packages.filter((x) => x.id !== b.dataset.pkgDel); });
      onCatalogMutated?.();
      showToast('Package deleted');
      paint();
    }));
    container.querySelector('#adm-enq-f')?.addEventListener('change', (e) => { enqFilter = e.target.value; paint(); });
    container.querySelectorAll('[data-enq-st]').forEach((sel) => sel.addEventListener('change', () => {
      store.update((d) => { const x = d.enquiries.find((q) => q.id === sel.dataset.enqSt); if (x) x.status = sel.value; });
      showToast('Enquiry status updated');
    }));
    container.querySelectorAll('[data-enq-note]').forEach((form) => form.addEventListener('submit', (e) => {
      e.preventDefault();
      const note = new FormData(form).get('note');
      store.update((d) => { const x = d.enquiries.find((q) => q.id === form.dataset.enqNote); if (x) x.notes.push(String(note)); });
      showToast('Note added');
      paint();
    }));
    container.querySelector('#adm-offer-add')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const val = Number(fd.get('value')) || 10;
      store.update((d) => d.offers.unshift({
        id: `of-${Date.now()}`, code: String(fd.get('code')).toUpperCase(), title: fd.get('title'),
        desc: 'Admin-created sample promotional offer.', discountType: 'percent', discountValue: val,
        discountLabel: `${val}% OFF (Sample)`, category: 'All', validUntil: '2027-12-31', active: true, terms: 'Demo offer.',
      }));
      showToast('Promo coupon published');
      paint();
    });
    container.querySelectorAll('[data-of-tog]').forEach((b) => b.addEventListener('click', () => {
      store.update((d) => { const o = d.offers.find((x) => x.id === b.dataset.ofTog); if (o) o.active = !o.active; });
      paint();
    }));
    container.querySelector('#adm-blog-add')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const title = String(fd.get('title'));
      store.update((d) => d.blogs.unshift({
        slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42),
        title, category: fd.get('category'), author: 'Admin (Demo)',
        date: new Date().toISOString().split('T')[0], readTime: '3 min read',
        image: './images/hero/santorini.webp', excerpt: String(fd.get('body')).slice(0, 110), body: String(fd.get('body')),
      }));
      showToast('Journal article published');
      e.target.reset();
    });
    container.querySelector('#adm-set-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      store.update((d) => { d.adminSettings = { ...d.adminSettings, siteName: fd.get('siteName'), timezone: fd.get('timezone'), smtpHost: fd.get('smtpHost'), autoLogoutMins: Number(fd.get('autoLogoutMins')) || 30 }; });
      showToast('System settings saved locally');
    });
    container.querySelector('#adm-export-json')?.addEventListener('click', () => {
      downloadJSONBackup('zolo-platform-backup.json', store.exportSnapshot());
      showToast('JSON backup downloaded');
    });
    container.querySelector('#adm-import-json')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const obj = JSON.parse(await file.text());
        store.restoreSnapshot(obj);
        onCatalogMutated?.();
        showToast('Backup restored and validated');
        paint();
      } catch (err) {
        showToast(`Restore failed: ${err.message}`);
      }
    });
  };

  paint();
}
