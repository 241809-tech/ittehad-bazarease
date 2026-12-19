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

module.exports = (url) => new DataSource({
  type: 'postgres', url, entities, synchronize: false,
  migrations: [RetailSchema1790000000000],
  logging: false
}).initialize()
