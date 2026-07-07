import { loadCatalog } from '../src/modules/catalog/loader';
import { calculatePrice } from '../src/modules/catalog/pricing';
const { catalog, issues } = loadCatalog(process.cwd() + '/catalog');
const warns = issues.filter(i => i.severity === 'warning');
console.log(`Productos totales: ${catalog.bySku.size} | activos: ${catalog.totalActive}`);
console.log(`Advertencias de precio (fuera de regla 55%): ${warns.length}`);
for (const w of warns) {
  const p = catalog.bySku.get(w.sku!)!;
  console.log(`  ${w.sku} (${w.file}): cost=${p.cost_mxn} catálogo=${p.price_mxn} esperado=${calculatePrice(p.cost_mxn!)}`);
}
