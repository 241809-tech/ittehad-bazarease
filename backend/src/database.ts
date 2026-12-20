import 'dotenv/config'
import { Injectable, OnModuleDestroy } from '@nestjs/common'
import { readFileSync, mkdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

export type Row = Record<string, any>
export class Sql {
  constructor(readonly query: (sql: string, args?: any[]) => Promise<Row[]>) { }
  async one(sql: string, args: any[] = []): Promise<Row> {
    return (await this.query(sql, args))[0]
  }
  async insert(table: string, data: Row) {
    const fields = Object.keys(data).filter(k => data[k] !== undefined)
    return this.one('insert into ' + table + ' (' + fields.join(',') + ') values (' +
      fields.map((_, i) => '$' + (i + 1)).join(',') + ') returning *', fields.map(k => data[k]))
  }
  async update(table: string, id: string, data: Row) {
    const fields = Object.keys(data).filter(k => data[k] !== undefined)
    if (!fields.length) return this.one('select * from ' + table + ' where id=$1', [id])
    return this.one('update ' + table + ' set ' + fields.map((k, i) => k + '=$' + (i + 2)).join(',') +
      ' where id=$1 returning *', [id, ...fields.map(k => data[k])])
  }
}

function server(client: any) {
  return new Sql(async (q, a = []) => {
    const result = await client.query(q, a)
    return Array.isArray(result?.[0]) && typeof result[1] === 'number' ? result[0] : result
  })
}

function local(client: any) {
  return new Sql(async (q, a = []) => (await client.query(q, a)).rows)
}

@Injectable()
export class Database implements OnModuleDestroy {
  private pg?: PGlite
  private source: any
  sql!: Sql
  async connect(migrate = false) {
    if (process.env.DATABASE_URL) {
      this.source = await require('../server/postgres.cjs')(process.env.DATABASE_URL)
      if (migrate) await this.source.runMigrations()
      this.sql = server(this.source)
    } else {
      if (process.env.DB_MODE !== 'embedded' || process.env.NODE_ENV === 'production')
        throw Error('Configure DATABASE_URL or run npm run setup for a local demo.')
      const path = process.env.DATA_DIR || './data/pg'
      mkdirSync(path, { recursive: true })
      const database = 'ittehad_bazaarease'
      const bootstrap = new PGlite(path)
      if (!(await bootstrap.query("select 1 from pg_database where datname='ittehad_bazaarease'")).rows.length)
        await bootstrap.exec('create database ittehad_bazaarease')
      await bootstrap.close()
      this.pg = new PGlite(path, { database })
      this.sql = local(this.pg)
      if (migrate) await this.pg.transaction(async t => {
        await t.exec('create table if not exists schema_version(version integer primary key)')
        for (const version of [1, 2, 3]) {
          if ((await t.query('select 1 from schema_version where version=$1', [version])).rows.length) continue
          await t.exec(readFileSync('migrations/' + String(version).padStart(3, '0') + '.sql', 'utf8'))
          await t.query('insert into schema_version values($1)', [version])
        }
      })
    }
    return this
  }
  async tx<T>(fn: (sql: Sql) => Promise<T>): Promise<T> {
    if (this.pg) return this.pg.transaction(t => fn(local(t)))
    return this.source.transaction((em: any) => fn(server(em)))
  }
  async onModuleDestroy() {
    if (this.pg) await this.pg.close()
    if (this.source?.isInitialized) await this.source.destroy()
  }
}
