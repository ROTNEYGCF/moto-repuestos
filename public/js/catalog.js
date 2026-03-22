/* ═══════════════════════════════════════════════════════
   catalog.js — Catálogo público de productos
   ═══════════════════════════════════════════════════════ */

const Catalog = {
  products: [],
  query: '',

  async init() {
    console.log('Catalog initializing...');
    const searchInput = document.getElementById('catalogSearch');
    if (searchInput) {
      let timeout;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(timeout);
        this.query = e.target.value;
        timeout = setTimeout(() => this.load(), 400);
      });
    }

    await this.load();
  },

  async load() {
    const container = document.getElementById('catalogContent');
    if (!container) return;

    try {
      // Usamos el mismo endpoint de productos pero con un límite mayor para el catálogo
      const data = await API.get(`/productos?q=${encodeURIComponent(this.query)}&limit=50`);
      this.products = data.data;
      this.render();
    } catch (e) {
      container.innerHTML = `<div class="empty-state"><h3>Error al cargar el catálogo</h3><p>${e.message}</p></div>`;
    }
  },

  render() {
    const container = document.getElementById('catalogContent');
    if (!container) return;

    if (this.products.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <h3>No se encontraron productos</h3>
          <p>Intenta con otra búsqueda o marca de moto.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="catalog-grid">
        ${this.products.map(p => {
          const cls = stockClass(p.stock, p.stock_minimo);
          const isAvailable = p.stock > 0;
          
          return `
            <div class="product-card">
              <div class="product-sku">${escHtml(p.sku)}</div>
              <div class="product-name">${escHtml(p.nombre)}</div>
              <div class="product-meta">
                ${p.marca_repuesto ? `Marca: ${escHtml(p.marca_repuesto)}<br>` : ''}
                ${p.categoria ? `Categoría: ${escHtml(p.categoria)}` : ''}
              </div>
              <div class="product-price">${formatCurrency(p.precio)}</div>
              <div class="product-stock">
                <span class="stock-dot ${cls}"></span>
                <span style="color:${isAvailable ? 'var(--success)' : 'var(--danger)'}">
                  ${isAvailable ? 'Disponible' : 'Agotado'}
                </span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }
};

// Iniciar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
  Catalog.init();
});
