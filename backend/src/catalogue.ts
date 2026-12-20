import { Body, Controller, Delete, Get, Header, Injectable, Module, Param, Patch, Post, Put, Query, Req, UploadedFile, UseInterceptors } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { IsBoolean, IsInt, IsIn, Min, Max, NotEquals } from 'class-validator'
import { Type } from 'class-transformer'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { Database, Sql, Row } from './database'
import { TextField, Id, Positive, Price, Optional, Public, Staff, Reason, found, pick, valid, check, token } from './common'

class Category {
  @TextField() name!: string
  @Optional() @TextField(800) description?: string
}
class Variant extends Category {
  @Positive() category_id!: number
  @TextField() sku!: string
  @TextField() design_code!: string
  @TextField() size!: string
  @TextField() colour!: string
  @Price() online_price!: number
  @Price() cost_price!: number
  @IsBoolean() bargaining_flag!: boolean
  @IsInt() @Min(0) @Max(10000000) opening!: number
}
class EditVariant {
  @Optional() @TextField() name?: string
  @Optional() @TextField(800) description?: string
  @Optional() @Positive() category_id?: number
  @Optional() @TextField() sku?: string
  @Optional() @TextField() design_code?: string
  @Optional() @TextField() size?: string
  @Optional() @TextField() colour?: string
  @Optional() @Price() online_price?: number
  @Optional() @Price() cost_price?: number
  @Optional() @IsBoolean() bargaining_flag?: boolean
  @Optional() @IsBoolean() active?: boolean
}
class Browse {
  @Optional() @TextField() q?: string
  @Optional() @Type(() => Number) @Positive() category?: number
  @Optional() @IsIn(['new', 'price', 'price-desc', 'name']) sort = 'new'
  @Optional() @IsIn(['true', 'false']) available?: string
  @Type(() => Number) @Positive() @Max(100000) page = 1
  @Type(() => Number) @Positive() @Max(100) limit = 20
}
class Adjustment extends Reason {
  @IsInt() @NotEquals(0) @Min(-10000000) @Max(10000000) delta!: number
}
class ImageOrder { @IsInt() @Min(0) @Max(1000) display_order!: number }

const view = `select p.id,p.sku,p.design_code,p.name,p.description,p.category_id,p.size,p.colour,
  p.online_price,p.bargaining_flag,p.created_at,c.name as category,i.quantity,
  (i.quantity>0 and p.active) as available, 'Online reference price (PKR)' as price_label,
  case when p.bargaining_flag then 'In-store bargaining available' end as notice,
  coalesce((select json_agg(json_build_object('id',id,'url',image_url,'display_order',display_order)
  order by display_order,id) from product_images where product_id=p.id),'[]') as images
  from products p join inventory i on p.id=i.product_id join categories c on c.id=p.category_id`
const variantFields = 'category_id name description sku design_code size colour online_price cost_price bargaining_flag active'

@Injectable()
export class CatalogueService {
  constructor(private db: Database) { }
  async create(dto: Variant, user: Row) {
    return this.db.tx(async tx => {
      const p = await tx.insert('products', pick(dto, variantFields))
      await tx.insert('inventory', { product_id: p.id, quantity: dto.opening })
      await tx.insert('stock_movements', { product_id: p.id, user_id: user.id, kind: 'Opening', delta: dto.opening, reason: 'Opening stock' })
      const qr = await this.assign(tx, p.id)
      return { ...p, qr_value: qr.qr_value, quantity: dto.opening }
    })
  }
  async assign(tx: Sql, id: number) {
    found(await tx.one('select id from products where id=$1 and active for update', [id]))
    return tx.insert('qr_records', { product_id: id, qr_value: token(), status: 'Active' })
  }
  async adjust(id: number, d: Adjustment, user: Row) {
    return this.db.tx(async tx => {
      const i = found(await tx.one('select * from inventory where product_id=$1 for update', [id]))
      check(i.quantity + d.delta >= 0, 'Insufficient stock')
      await tx.insert('stock_movements', { product_id: id, user_id: user.id, kind: 'Adjustment', delta: d.delta, reason: d.reason })
      return tx.update('inventory', i.id, { quantity: i.quantity + d.delta })
    })
  }
  async image(file: any, id: number, replace = false) {
    const buf: Buffer = file?.buffer
    valid(buf && buf.length >= 12, 'Select a JPEG, PNG or WebP image')
    const ext = buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'png' :
      buf.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'jpeg' :
        buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP' ? 'webp' : null
    valid(ext && file.mimetype === 'image/' + ext, 'Unsupported or mismatched image')
    const url = '/uploads/' + token() + '.' + ext
    await mkdir('uploads', { recursive: true })
    await writeFile('.' + url, buf, { flag: 'wx' })
    try {
      const result = await this.db.tx(async tx => {
        if (!replace) return { image: await tx.insert('product_images', { product_id: id, image_url: url, display_order: 0 }), old: null }
        const old = found(await tx.one('select image_url from product_images where id=$1 for update', [id]))
        return { image: await tx.update('product_images', String(id), { image_url: url }), old: old.image_url }
      })
      if (result.old) await unlink('.' + result.old).catch(() => { })
      return result.image
    } catch (e) { await unlink('.' + url).catch(() => { }); throw e }
  }
}

const upload = () => UseInterceptors(FileInterceptor('file', { limits: { files: 1, fileSize: 5 * 1024 * 1024 } }))
@Controller()
class CatalogueController {
  constructor(private db: Database, private service: CatalogueService) { }
  @Public() @Get('categories') categories() { return this.db.sql.query('select * from categories order by name') }
  @Post('categories') add(@Body() d: Category) { return this.db.sql.insert('categories', pick(d, 'name description')) }
  @Put('categories/:id') async rename(@Id() id: number, @Body() d: Category) { return found(await this.db.sql.update('categories', String(id), pick(d, 'name description'))) }
  @Delete('categories/:id') async remove(@Id() id: number) { return found(await this.db.sql.one('delete from categories where id=$1 returning id', [id])) }

  @Public() @Get('products') browse(@Query() d: Browse) {
    const sort = ({ price: 'p.online_price', 'price-desc': 'p.online_price desc', name: 'p.name' } as Row)[d.sort] || 'p.created_at desc'
    return this.db.sql.query(view + ` where p.active and ($1::bigint is null or category_id=$1)
      and concat_ws(' ',p.name,p.sku,p.design_code,p.colour,p.size) ilike $2
      and ($3::boolean is null or (quantity>0)=$3) order by `+ sort + ',p.id desc limit $4 offset $5',
      [d.category ?? null, '%' + (d.q || '') + '%', d.available === undefined ? null : d.available === 'true', d.limit, (d.page - 1) * d.limit])
  }
  @Staff() @Get('counter/products') search(@Query('q') term: string) {
    valid(typeof term === 'string' && term.trim() && term.length <= 120, 'Enter a name or SKU')
    return this.db.sql.query(`select p.id,p.sku,p.name,p.size,p.colour,p.online_price,p.bargaining_flag,i.quantity,q.qr_value
      from products p join inventory i on i.product_id=p.id join qr_records q on q.product_id=p.id and q.status='Active'
      where p.active and concat_ws(' ',p.name,p.sku,p.design_code,p.colour,p.size) ilike $1 order by p.name,p.id limit 25`, ['%' + term.trim() + '%'])
  }
  @Public() @Get('products/:id') async detail(@Id() id: number) { return found(await this.db.sql.one(view + ' where p.active and p.id=$1', [id])) }
  @Post('products') create(@Body() d: Variant, @Req() req: any) { return this.service.create(d, req.user) }
  @Patch('products/:id') async edit(@Id() id: number, @Body() d: EditVariant) { return found(await this.db.sql.update('products', String(id), pick(d, variantFields))) }
  @Delete('products/:id') archive(@Id() id: number) { return this.edit(id, { active: false }) }
  @Get('inventory') inventory() {
    return this.db.sql.query(`select p.*,i.quantity,(i.quantity<=2) low_stock,q.qr_value from products p
      join inventory i on i.product_id=p.id left join qr_records q on q.product_id=p.id and q.status='Active' order by p.id`)
  }
  @Get('inventory/:id') history(@Id() id: number) { return this.db.sql.query('select * from stock_movements where product_id=$1 order by id desc', [id]) }
  @Post('inventory/:id') adjust(@Id() id: number, @Body() d: Adjustment, @Req() req: any) { return this.service.adjust(id, d, req.user) }
  @Post('products/:id/images') @upload() image(@Id() id: number, @UploadedFile() file: any) { return this.service.image(file, id) }
  @Put('images/:id') @upload() replace(@Id() id: number, @UploadedFile() file: any) { return this.service.image(file, id, true) }
  @Patch('images/:id') async reorder(@Id() id: number, @Body() d: ImageOrder) { return found(await this.db.sql.update('product_images', String(id), { display_order: d.display_order })) }
  @Delete('images/:id') async drop(@Id() id: number) {
    const row = found(await this.db.sql.one('delete from product_images where id=$1 returning *', [id]))
    await unlink('.' + row.image_url).catch(() => { })
    return { id }
  }
  @Post('products/:id/qr') issue(@Id() id: number) { return this.db.tx(tx => this.service.assign(tx, id)) }
  @Delete('products/:id/qr') async retire(@Id() id: number) {
    return found(await this.db.sql.one("update qr_records set status='Inactive' where product_id=$1 and status='Active' returning id,status", [id]))
  }
  @Staff() @Get('qr/:token') async scan(@Param('token') value: string) {
    return found(await this.db.sql.one(view + " join qr_records q on q.product_id=p.id where q.status='Active' and q.qr_value=$1 and p.active", [value]))
  }
  @Get('products/:id/label') @Header('Content-Type', 'image/svg+xml') @Header('Content-Disposition', 'attachment; filename="label.svg"')
  async label(@Id() id: number) {
    const row = found(await this.db.sql.one("select qr_value from qr_records where product_id=$1 and status='Active'", [id]))
    const QR = require('../qr')
    const qr = new QR(4, 0)
    qr.addData(row.qr_value)
    qr.make()
    const n = qr.getModuleCount()
    let path = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'
    return `<svg xmlns="http://www.w3.org/2000/svg" width="410" height="410" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="${path}"/></svg>`
  }
  @Public() @Get('shop') async shop(@Query('product') id?: string) {
    const address = process.env.SHOP_ADDRESS || 'Dhoom Chowk, Kot Addu, Punjab, Pakistan'
    const phone = process.env.SHOP_WHATSAPP || ''
    valid(id === undefined || (typeof id === 'string' && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))), 'Invalid product identifier')
    const item = id ? await this.detail(Number(id)) : null
    const question = 'Please tell me more about ' + (item ? item.name + ' (' + item.sku + ')' : 'your new designs')
    return {
      name: process.env.SHOP_NAME || 'ITTEHAD FASHION', address, maps: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address),
      whatsapp: /^[1-9]\d{7,14}$/.test(phone) ? 'https://wa.me/' + phone + '?text=' + encodeURIComponent(question) : null,
      popular: (await this.db.sql.query(`select product_id from sale_items l join sales s on s.id=l.sale_id
        join products p on p.id=l.product_id where s.status='Confirmed' and p.active group by product_id order by sum(l.quantity) desc,product_id limit 4`)).map(x => x.product_id),
      payment_methods: ['Cash', 'Manual'], sadapay_enabled: false
    }
  }
}
@Module({ controllers: [CatalogueController], providers: [CatalogueService] })
export class CatalogueModule { }
