export function generateCsvTemplate(): string {
  const lines = [
    'Company Name: Demo Commerce Store',
    'date,sales,product_id,product_category,product_subcategory,revenue,unit_cost,customer_id,region,sub_region,promotion_id,customer_age,customer_gender,payment_method,stock_level,reorder_point',
    '2026-01-01,24,SKU-101,Electronics,Audio,2400,45,CUST-1001,North,Delhi,PROMO-NEWYEAR,29,Female,Credit Card,120,40',
    '2026-01-01,15,SKU-102,Apparel,Footwear,1350,38,CUST-1002,West,Mumbai,,34,Male,UPI,25,35',
    '2026-01-02,19,SKU-103,Home,Kitchen,1520,30,CUST-1003,South,Bengaluru,,27,Female,Debit Card,280,50',
  ];
  return lines.join('\n');
}

export function generateDemoStoreCsv(): string {
  const skus = [
    { id: 'SKU-101', cat: 'Electronics', sub: 'Wireless Audio', price: 120, cost: 52, base: 22, stock: 18, reorder: 35 },
    { id: 'SKU-102', cat: 'Apparel', sub: 'Running Shoes', price: 95, cost: 40, base: 18, stock: 95, reorder: 30 },
    { id: 'SKU-103', cat: 'Home', sub: 'Smart Kettles', price: 75, cost: 31, base: 14, stock: 420, reorder: 40 },
    { id: 'SKU-104', cat: 'Accessories', sub: 'Laptop Sleeves', price: 45, cost: 16, base: 26, stock: 22, reorder: 40 },
  ];

  const regions = [
    { region: 'West', sub: 'Mumbai' },
    { region: 'North', sub: 'Delhi' },
    { region: 'South', sub: 'Bengaluru' },
    { region: 'East', sub: 'Kolkata' },
  ];
  const payments = ['UPI', 'Credit Card', 'Debit Card', 'Net Banking'];
  const genders = ['Female', 'Male'];

  const rows: string[] = [
    'Company Name: CommerceCast Demo Store',
    'date,sales,product_id,product_category,product_subcategory,revenue,unit_cost,customer_id,region,sub_region,promotion_id,customer_age,customer_gender,payment_method,stock_level,reorder_point',
  ];

  const today = new Date();
  for (let d = 59; d >= 0; d--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - d);
    const iso = dt.toISOString().slice(0, 10);
    const dayOfWeek = dt.getDay();
    const weekendFactor = dayOfWeek === 0 || dayOfWeek === 6 ? 1.28 : 1.0;
    const trendFactor = 1 + (59 - d) * 0.004;

    skus.forEach((sku, idx) => {
      const wave = 1 + 0.15 * Math.sin((d + idx * 3) * 0.45);
      const isPromo = d % 14 === 0 && idx % 2 === 0;
      const promoFactor = isPromo ? 1.35 : 1.0;
      const units = Math.max(1, Math.round(sku.base * weekendFactor * trendFactor * wave * promoFactor));
      const revenue = Math.round(units * sku.price * (isPromo ? 0.9 : 1));
      const reg = regions[(d + idx) % regions.length];
      const custId = `CUST-${1000 + ((d * 7 + idx * 13) % 140)}`;
      const age = 22 + ((d + idx * 5) % 32);
      const gender = genders[(d + idx) % genders.length];
      const payment = payments[(d + idx) % payments.length];
      const promoId = isPromo ? 'PROMO-WEEKEND10' : '';

      rows.push(
        `${iso},${units},${sku.id},${sku.cat},${sku.sub},${revenue},${sku.cost},${custId},${reg.region},${reg.sub},${promoId},${age},${gender},${payment},${sku.stock},${sku.reorder}`
      );
    });
  }

  return rows.join('\n');
}
