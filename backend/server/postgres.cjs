const {DataSource} = require('typeorm')
const entities = require('./entities.cjs')

class RetailSchema1790000000000 {
  async up(runner) {
    await runner.query(require('fs').readFileSync('migrations/001.sql','utf8'))
  }
  async down(runner) {
    await runner.query('drop table reports, stock_movements, sale_items, sales, payments, deliveries, order_items, orders, customers, qr_records, inventory, product_images, products, categories, staff; drop function protect_history()')
  }
}

class PaymentReceipts1790000000001 {
  async up(runner) {
    await runner.query(require('fs').readFileSync('migrations/002.sql','utf8'))
  }
  async down(runner) {
    await runner.query(`update payments set reference='local-'||id||'-'||request_key where reference is null;
      alter table payments drop constraint payment_identity, alter column reference set not null, drop column request_key`)
  }
}

module.exports = (url) => new DataSource({
  type: 'postgres', url, entities, synchronize: false,
  migrations: [RetailSchema1790000000000, PaymentReceipts1790000000001],
  logging: false
}).initialize()
