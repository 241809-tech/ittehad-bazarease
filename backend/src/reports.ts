import { Controller, Get, Module, Post, Query, Req } from '@nestjs/common'
import { IsIn, Matches } from 'class-validator'
import { Database, Row } from './database'
import { Optional, valid } from './common'

class Period {
  @Optional() @Matches(/^\d{4}-\d{2}-\d{2}$/) from?: string
  @Optional() @Matches(/^\d{4}-\d{2}-\d{2}$/) to?: string
  @Optional() @IsIn(['daily', 'weekly', 'monthly']) period?: string
}
export function dates(q: Period) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Karachi' }).format(new Date())
  const date = new Date((q.from || today) + 'T00:00:00Z')
  function iso(d: Date) { valid(Number.isFinite(+d), 'Invalid date'); return d.toISOString().slice(0, 10) }
  valid(!q.from || iso(date) === q.from, 'Invalid start')
  if (q.period === 'monthly') date.setUTCDate(1)
  if (q.period === 'weekly') date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7)
  const from = iso(date)
  if (q.period === 'monthly') date.setUTCMonth(date.getUTCMonth() + 1, 0)
  if (q.period === 'weekly') date.setUTCDate(date.getUTCDate() + 6)
  const to = q.to || iso(date)
  valid(iso(new Date(to + 'T00:00:00Z')) === to && to >= from, 'Invalid end')
  return [from, to]
}
const range = (field: string) => field + ">=($1::date::timestamp at time zone 'Asia/Karachi') and " + field + "<(($2::date+1)::timestamp at time zone 'Asia/Karachi')"
const lines = " from sale_items l join sales s on s.id=l.sale_id where s.status='Confirmed' and " + range('s.sold_at')
@Controller('reports')
class ReportController {
  constructor(private db: Database) { }
  @Get() async report(@Query() q: Period) {
    const period = dates(q)
    return this.db.tx(async tx => {
      await tx.query('set transaction isolation level repeatable read')
      const metrics = await tx.one(`select count(distinct sale_id) sales,coalesce(sum(quantity),0) units_sold,
        coalesce(sum(quantity*unit_price),0) total_sales,coalesce(sum(quantity*unit_cost),0) cost,
        coalesce(sum(quantity*(unit_price-unit_cost)),0) estimated_profit`+ lines, period)
      return {
        from: period[0], to: period[1], currency: 'PKR', ...metrics,
        best_sellers: await tx.query('select product_id,sku,sum(quantity) units' + lines + ' group by product_id,sku order by units desc,sku limit 10', period),
        by_staff: await tx.query('select worker_id,count(distinct sale_id) sales,sum(quantity*unit_price) revenue' + lines + ' group by worker_id', period),
        daily: await tx.query("select (sold_at at time zone 'Asia/Karachi')::date::text as day,sum(quantity*unit_price) revenue" + lines + ' group by 1 order by 1', period),
        orders: await tx.query('select status,count(*) orders from orders where ' + range('created_at') + ' group by status', period),
        payments: await tx.query('select status,method,sum(amount) amount from payments where ' + range('created_at') + ' group by status,method', period),
        outstanding: (await tx.one(`select coalesce(sum(total-coalesce((select sum(amount) from payments p
          where p.order_id=s.order_id and p.status='Successful'),0)),0) amount from sales s
          where order_id is not null and s.status='Confirmed' and `+ range('sold_at'), period)).amount,
        stock_now: await tx.one('select coalesce(sum(quantity),0) units,count(*) filter(where quantity<=2) low_stock,count(*) filter(where quantity=0) unavailable from inventory join products on products.id=product_id where active')
      }
    })
  }
  @Post('snapshots') async snapshot(@Query() q: Period, @Req() req: any) {
    const r: Row = await this.report(q)
    return this.db.sql.insert('reports', { generated_by: req.user.id, period_start: r.from, period_end: r.to, total_sales: r.total_sales, estimated_profit: r.estimated_profit, units_sold: r.units_sold })
  }
  @Get('snapshots') list() { return this.db.sql.query('select * from reports order by id desc') }
}
@Module({ controllers: [ReportController] })
export class ReportModule { }
